/*
 * ParkHust – Firmware cổng quẹt thẻ Arduino Uno
 *
 * Chức năng chính:
 *  - Đọc thẻ RFID RC522 qua chuẩn SPI (chống quẹt lặp theo UID).
 *  - Nút/công tắc đổi chiều quẹt thẻ: IN (Vào) / OUT (Ra).
 *  - Kiểm tra sức chứa bãi xe: còn chỗ mới mở barie, đầy thì từ chối.
 *  - Điều khiển Servo SG90 mở barie (90°) và tự đóng (0°) khi xe đi qua mắt IR
 *    (hoặc hết thời gian chờ an toàn).
 *  - Phản hồi LED Xanh/Đỏ, còi Buzzer (1 bíp = mở, 3 bíp = đầy/lỗi),
 *    và vòng LED RGB WS2812B 12 bóng hiển thị số chỗ trống trực quan.
 *  - Xuất sự kiện JSON 1 dòng qua Serial (115200 baud) sẵn sàng nối bridge
 *    gửi thẳng lên API POST /api/swipes của web ParkHust.
 *
 * Thư viện cần cài trong Arduino IDE (Library Manager):
 *  - MFRC522 (by GithubCommunity)
 *  - Servo (có sẵn trong Arduino IDE)
 *  - Adafruit NeoPixel (nếu bật USE_WS2812B = 1)
 */

#include <SPI.h>
#include <MFRC522.h>
#include <Servo.h>

// ===================== CẤU HÌNH TÙY CHỌN =====================
#define USE_WS2812B       1    // 1: dùng vòng LED WS2812B 12 bóng (Buzzer ở A5)
                               // 0: chỉ dùng LED Xanh/Đỏ rời (Buzzer ở D7)
#define USE_IR_SENSOR     0    // 0: tắt IR (đang tháo thanh IR 5 đèn, đóng barie sau NO_IR_HOLD_MS)
#define IR_ACTIVE_LOW     1    // 1: module xuất LOW khi có xe; 0: xuất HIGH
#define USE_TOGGLE_BUTTON 1    // 1: nút nhấn tạm (nhấn đổi IN <-> OUT)
                               // 0: công tắc gạt (LOW = OUT, HIGH = IN)

#define PARKING_ID        "d3-d5"
#define GATE_ID           "d3-d5-main"

// Sức chứa bãi xe demo (khớp 12 bóng WS2812B để dễ nhìn trực quan)
const int TOTAL_SLOTS = 12;

// Ngưỡng thời gian (ms)
const unsigned long SWIPE_COOLDOWN_MS  = 1200;  // Chống quẹt lặp cùng 1 thẻ
const unsigned long DEBOUNCE_MS        = 60;    // Chống dội nút Vào/Ra
const unsigned long LONG_PRESS_MS      = 800;   // Nhấn giữ nút D2 để đổi chiều IN <-> OUT
const unsigned long GATE_OPEN_MAX_MS   = 6000;  // Quá thời gian này tự đóng barie
const unsigned long GATE_CLEAR_DELAY   = 600;   // Đợi thêm sau khi xe rời mắt IR
const unsigned long NO_IR_HOLD_MS      = 2000;  // Giữ mở nếu tắt cảm biến IR

// Góc Servo SG90
const int GATE_CLOSED_ANGLE = 0;
const int GATE_OPEN_ANGLE   = 90;

// ===================== SƠ ĐỒ CHÂN ARDUINO UNO =====================
const uint8_t PIN_RST      = 9;    // RC522 RST
const uint8_t PIN_SS       = 10;   // RC522 SDA (SS)
const uint8_t PIN_MODE     = 2;    // Công tắc / nút Vào-Ra (INPUT_PULLUP)
const uint8_t PIN_IR       = 3;    // OUT3 thanh IR dò line 5 kênh
const uint8_t PIN_LED_OK   = 4;    // LED Xanh (+ qua trở 220Ω)
const uint8_t PIN_LED_ERR  = 5;    // LED Đỏ (+ qua trở 220Ω)
const uint8_t PIN_SERVO    = 6;    // Tín hiệu Servo SG90 (dây Cam)

#if USE_WS2812B
  #include <Adafruit_NeoPixel.h>
  const uint8_t PIN_RING       = A4;   // DIN vòng LED WS2812B
  const uint8_t PIN_BUZZER     = A5;   // Buzzer cấu hình kèm WS2812B
  const uint8_t RING_LEDS      = 12;
  const uint8_t RING_BRIGHT    = 30;   // Độ sáng thấp để không sụt nguồn USB
  Adafruit_NeoPixel ring(RING_LEDS, PIN_RING, NEO_GRB + NEO_KHZ800);
#else
  const uint8_t PIN_BUZZER     = 7;    // Buzzer cấu hình cơ bản
#endif

// ===================== BIẾN TOÀN CỤC =====================
MFRC522 rfid(PIN_SS, PIN_RST);
Servo gateServo;

enum Direction : uint8_t { DIR_IN = 0, DIR_OUT = 1 };
Direction currentDir = DIR_IN;

int currentCars = 0;

// Trạng thái nút / công tắc
bool lastRawButton = HIGH;
bool stableButton  = HIGH;
unsigned long lastDebounceMs = 0;
unsigned long buttonPressStartMs = 0;
bool longPressHandled = false;

// Chống quẹt lặp UID
char lastUid[21] = "";
unsigned long lastSwipeMs = 0;

// Tự động phát hiện và khởi tạo lại RC522 nếu lỏng tiếp xúc
unsigned long lastRfidCheckMs = 0;
byte lastRfidVer = 0xFF;

// Máy trạng thái barie (không block Serial)
enum GateState : uint8_t { GATE_IDLE, GATE_WAIT_CAR, GATE_WAIT_CLEAR, GATE_CLOSING_WAIT };
GateState gateState = GATE_IDLE;
unsigned long gateStateMs = 0;

// ===================== HÀM HỖ TRỢ PHẦN CỨNG =====================
bool isIrBlocked() {
#if USE_IR_SENSOR
  int v = digitalRead(PIN_IR);
  return IR_ACTIVE_LOW ? (v == LOW) : (v == HIGH);
#else
  return false;
#endif
}

void beepTimes(uint8_t count, uint16_t onMs, uint16_t offMs) {
  for (uint8_t i = 0; i < count; i++) {
    digitalWrite(PIN_BUZZER, HIGH);
    delay(onMs);
    digitalWrite(PIN_BUZZER, LOW);
    if (i + 1 < count) {
      delay(offMs);
    }
  }
}

#if USE_WS2812B
void ringFill(uint8_t r, uint8_t g, uint8_t b) {
  uint32_t color = ring.Color(r, g, b);
  for (uint8_t i = 0; i < RING_LEDS; i++) {
    ring.setPixelColor(i, color);
  }
  ring.show();
}

void updateRingCapacity() {
  int freeSlots = TOTAL_SLOTS - currentCars;
  if (freeSlots <= 0) {
    // Hết chỗ: đỏ cả vòng
    ringFill(255, 0, 0);
    return;
  }

  // Số bóng xanh lá tỷ lệ với số chỗ trống (1:1 khi TOTAL_SLOTS == 12)
  int greenCount = (int)((long)freeSlots * RING_LEDS / TOTAL_SLOTS);
  if (greenCount == 0) greenCount = 1;

  for (uint8_t i = 0; i < RING_LEDS; i++) {
    if (i < greenCount) {
      ring.setPixelColor(i, ring.Color(0, 220, 0));   // Chỗ trống: xanh lá
    } else {
      ring.setPixelColor(i, ring.Color(40, 0, 0));    // Đã đỗ: đỏ dịu
    }
  }
  ring.show();
}

void ringFlash(uint8_t r, uint8_t g, uint8_t b, uint8_t times) {
  for (uint8_t i = 0; i < times; i++) {
    ringFill(r, g, b);
    delay(120);
    ringFill(0, 0, 0);
    delay(80);
  }
  updateRingCapacity();
}
#endif

void setStatusLeds(bool okOn, bool errOn) {
  digitalWrite(PIN_LED_OK, okOn ? HIGH : LOW);
  digitalWrite(PIN_LED_ERR, errOn ? HIGH : LOW);
}

void openGate() {
  gateServo.write(GATE_OPEN_ANGLE);
  gateState = GATE_WAIT_CAR;
  gateStateMs = millis();
}

void closeGate() {
  gateServo.write(GATE_CLOSED_ANGLE);
  gateState = GATE_IDLE;
  setStatusLeds(false, false);
#if USE_WS2812B
  updateRingCapacity();
#endif
}

// ===================== XUẤT LOG JSON RA SERIAL =====================
const char* dirToStr(Direction d) {
  return (d == DIR_IN) ? "IN" : "OUT";
}

void emitSwipeJson(const char* uid, Direction dir, bool accepted, const char* reason) {
  int freeSlots = TOTAL_SLOTS - currentCars;
  if (freeSlots < 0) freeSlots = 0;

  Serial.print(F("{\"event\":\"swipe\",\"parking\":\""));
  Serial.print(F(PARKING_ID));
  Serial.print(F("\",\"gate\":\""));
  Serial.print(F(GATE_ID));
  Serial.print(F("\",\"uid\":\""));
  Serial.print(uid);
  Serial.print(F("\",\"direction\":\""));
  Serial.print(dirToStr(dir));
  Serial.print(F("\",\"accepted\":"));
  Serial.print(accepted ? F("true") : F("false"));
  if (reason != nullptr && reason[0] != '\0') {
    Serial.print(F(",\"reason\":\""));
    Serial.print(reason);
    Serial.print('"');
  }
  Serial.print(F(",\"cars\":"));
  Serial.print(currentCars);
  Serial.print(F(",\"free\":"));
  Serial.print(freeSlots);
  Serial.print(F(",\"total\":"));
  Serial.print(TOTAL_SLOTS);
  Serial.println('}');
}

bool isValidRfidVersion(byte v) {
  return v == 0x91 || v == 0x92 || v == 0x88 || v == 0x12;
}

void printRfidDiagnostic() {
  byte v = rfid.PCD_ReadRegister(rfid.VersionReg);
  Serial.print(F("[RFID] VersionReg=0x"));
  if (v < 0x10) Serial.print('0');
  Serial.print(v, HEX);
  if (isValidRfidVersion(v)) {
    Serial.println(F(" (OK - RC522 ket noi tot)"));
  } else if (v == 0x00 || v == 0xFF) {
    Serial.println(F(" (LOI - khong thay RC522, kiem tra day 3.3V/GND/D9-D13)"));
  } else {
    Serial.println(F(" (LA - chip clone hoac nhieu SPI)"));
  }
}

void maintainRfidConnection() {
  unsigned long now = millis();
  if ((now - lastRfidCheckMs) < 1500) return;
  lastRfidCheckMs = now;

  byte v = rfid.PCD_ReadRegister(rfid.VersionReg);
  if (!isValidRfidVersion(v)) {
    rfid.PCD_Init();
    rfid.PCD_SetAntennaGain(rfid.RxGain_max);
    v = rfid.PCD_ReadRegister(rfid.VersionReg);
  }
  if (v != lastRfidVer) {
    lastRfidVer = v;
    printRfidDiagnostic();
    if (isValidRfidVersion(v)) {
      beepTimes(2, 40, 40);
    }
  }
}

void printStatus() {
  int freeSlots = TOTAL_SLOTS - currentCars;
  Serial.print(F("[STATUS] mode="));
  Serial.print(dirToStr(currentDir));
  Serial.print(F(" cars="));
  Serial.print(currentCars);
  Serial.print('/');
  Serial.print(TOTAL_SLOTS);
  Serial.print(F(" free="));
  Serial.print(freeSlots);
  Serial.print(F(" ir="));
  Serial.println(isIrBlocked() ? F("BLOCKED") : F("CLEAR"));
  printRfidDiagnostic();
}

// ===================== NGHIỆP VỤ QUẸT THẺ =====================
void processSwipe(const char* uid) {
  unsigned long now = millis();

  // Chống quẹt lặp cùng 1 thẻ trong SWIPE_COOLDOWN_MS
  if (strcmp(uid, lastUid) == 0 && (now - lastSwipeMs) < SWIPE_COOLDOWN_MS) {
    return;
  }
  strncpy(lastUid, uid, sizeof(lastUid) - 1);
  lastUid[sizeof(lastUid) - 1] = '\0';
  lastSwipeMs = now;

  // Nếu barie chưa đóng hẳn thì tạm từ chối để tránh xung đột
  if (gateState != GATE_IDLE) {
    setStatusLeds(false, true);
    beepTimes(2, 70, 60);
    emitSwipeJson(uid, currentDir, false, "GATE_BUSY");
    return;
  }

  if (currentDir == DIR_IN) {
    if (currentCars >= TOTAL_SLOTS) {
      // Bãi đã đầy -> Từ chối
      setStatusLeds(false, true);
#if USE_WS2812B
      ringFlash(255, 0, 0, 2);
#endif
      beepTimes(3, 100, 80);
      emitSwipeJson(uid, DIR_IN, false, "FULL");
      setStatusLeds(false, false);
      return;
    }

    // Hợp lệ: cho xe vào
    currentCars++;
    setStatusLeds(true, false);
    beepTimes(1, 100, 0);
#if USE_WS2812B
    ringFlash(0, 120, 255, 1);  // Nháy xanh dương khi VAO
#endif
    emitSwipeJson(uid, DIR_IN, true, "");
    openGate();
  } else {
    // Chiều RA
    if (currentCars <= 0) {
      // Bãi đang trống (không có xe để trừ)
      setStatusLeds(false, true);
#if USE_WS2812B
      ringFlash(255, 0, 0, 2);
#endif
      beepTimes(3, 80, 70);
      emitSwipeJson(uid, DIR_OUT, false, "EMPTY");
      setStatusLeds(false, false);
      return;
    }

    // Hợp lệ: cho xe ra
    currentCars--;
    setStatusLeds(true, false);
    beepTimes(1, 100, 0);
#if USE_WS2812B
    ringFlash(255, 180, 0, 1);  // Nháy vàng khi RA
#endif
    emitSwipeJson(uid, DIR_OUT, true, "");
    openGate();
  }
}

void formatUid(const MFRC522::Uid& uid, char* out, size_t outSize) {
  size_t pos = 0;
  for (byte i = 0; i < uid.size && (pos + 2) < outSize; i++) {
    uint8_t b = uid.uidByte[i];
    const char hex[] = "0123456789ABCDEF";
    out[pos++] = hex[(b >> 4) & 0x0F];
    out[pos++] = hex[b & 0x0F];
  }
  out[pos] = '\0';
}

// ===================== ĐỌC NÚT / CÔNG TẮC VÀO-RA =====================
void updateModeInput() {
  bool raw = digitalRead(PIN_MODE);
  if (raw != lastRawButton) {
    lastDebounceMs = millis();
    lastRawButton = raw;
  }

  if ((millis() - lastDebounceMs) >= DEBOUNCE_MS && raw != stableButton) {
    stableButton = raw;
#if USE_TOGGLE_BUTTON
    if (stableButton == LOW) {
      buttonPressStartMs = millis();
      longPressHandled = false;
    } else {
      // Nhả nút trước khi đủ LONG_PRESS_MS -> coi là 1 lượt quẹt thẻ
      if (!longPressHandled) {
        processSwipe("BTN00001");
      }
    }
#else
    currentDir = (stableButton == LOW) ? DIR_OUT : DIR_IN;
    Serial.print(F("[MODE] "));
    Serial.println(dirToStr(currentDir));
#endif
  }

#if USE_TOGGLE_BUTTON
  if (stableButton == LOW && !longPressHandled &&
      (millis() - buttonPressStartMs) >= LONG_PRESS_MS) {
    longPressHandled = true;
    currentDir = (currentDir == DIR_IN) ? DIR_OUT : DIR_IN;
    beepTimes(2, 50, 50);
    Serial.print(F("[MODE] "));
    Serial.println(dirToStr(currentDir));
  }
#endif
}

// ===================== CẬP NHẬT TRẠNG THÁI BARIE =====================
void updateGateState() {
  if (gateState == GATE_IDLE) return;

  unsigned long elapsed = millis() - gateStateMs;

#if USE_IR_SENSOR
  switch (gateState) {
    case GATE_WAIT_CAR:
      if (isIrBlocked()) {
        gateState = GATE_WAIT_CLEAR;
        gateStateMs = millis();
      } else if (elapsed >= GATE_OPEN_MAX_MS) {
        // Không có xe đi qua sau timeout -> tự đóng an toàn
        closeGate();
      }
      break;

    case GATE_WAIT_CLEAR:
      if (!isIrBlocked()) {
        gateState = GATE_CLOSING_WAIT;
        gateStateMs = millis();
      } else if (elapsed >= GATE_OPEN_MAX_MS) {
        closeGate();
      }
      break;

    case GATE_CLOSING_WAIT:
      if (isIrBlocked()) {
        // Xe chưa qua hẳn -> quay lại đợi
        gateState = GATE_WAIT_CLEAR;
        gateStateMs = millis();
      } else if (elapsed >= GATE_CLEAR_DELAY) {
        closeGate();
      }
      break;

    default:
      break;
  }
#else
  if (elapsed >= NO_IR_HOLD_MS) {
    closeGate();
  }
#endif
}

// ===================== LỆNH TEST QUA SERIAL MONITOR =====================
void handleSerialCommands() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    switch (c) {
      case 'i':
      case 'I':
        currentDir = DIR_IN;
        Serial.println(F("[MODE] IN"));
        break;
      case 'o':
      case 'O':
        currentDir = DIR_OUT;
        Serial.println(F("[MODE] OUT"));
        break;
      case 't':
      case 'T':
        processSwipe("TEST0001");
        break;
      case 'r':
      case 'R':
        currentCars = 0;
        closeGate();
        Serial.println(F("[RESET] cars=0"));
        break;
      case '?':
        printStatus();
        break;
      default:
        break;
    }
  }
}

// ===================== SETUP & LOOP =====================
void setup() {
  Serial.begin(115200);

  pinMode(PIN_MODE, INPUT_PULLUP);
  bool initBtn = digitalRead(PIN_MODE);
  lastRawButton = initBtn;
  stableButton = initBtn;
  longPressHandled = (initBtn == LOW);
  pinMode(PIN_LED_OK, OUTPUT);
  pinMode(PIN_LED_ERR, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

#if USE_IR_SENSOR
  pinMode(PIN_IR, INPUT);
#endif

#if !USE_TOGGLE_BUTTON
  currentDir = (digitalRead(PIN_MODE) == LOW) ? DIR_OUT : DIR_IN;
#endif

  digitalWrite(PIN_BUZZER, LOW);
  setStatusLeds(false, false);

  gateServo.attach(PIN_SERVO);
  gateServo.write(GATE_CLOSED_ANGLE);

  SPI.begin();
  delay(50);
  rfid.PCD_Init();
  rfid.PCD_SetAntennaGain(rfid.RxGain_max);

#if USE_WS2812B
  ring.begin();
  ring.setBrightness(RING_BRIGHT);
  updateRingCapacity();
#endif

  beepTimes(1, 80, 0);
  Serial.println(F("[READY] ParkHust Gate Arduino Uno"));
  Serial.println(F("Lenh test Serial: i=IN | o=OUT | t=quet gia lap | r=reset | ?=trang thai"));
  printStatus();
  lastRfidVer = rfid.PCD_ReadRegister(rfid.VersionReg);
}

void loop() {
  updateModeInput();
  updateGateState();
  handleSerialCommands();

  if (gateState == GATE_IDLE) {
    maintainRfidConnection();
  }

  // Kiểm tra thẻ RFID mới
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) {
    return;
  }

  char uidBuf[21];
  formatUid(rfid.uid, uidBuf, sizeof(uidBuf));

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  processSwipe(uidBuf);
}
