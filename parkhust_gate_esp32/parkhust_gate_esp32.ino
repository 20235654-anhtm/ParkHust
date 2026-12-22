/*
 * ParkHust – Firmware cổng quẹt thẻ ESP32 DevKit (Wi-Fi trực tiếp, không cần PC bridge)
 *
 * Chức năng chính:
 *  - Giữ nguyên toàn bộ linh kiện từ bản Arduino Uno: RC522, Servo SG90,
 *    thanh IR dò line 1 kênh, nút/công tắc Vào-Ra, LED Xanh/Đỏ, Buzzer, vòng WS2812B 12 bóng.
 *  - Kết nối Wi-Fi 2.4GHz và gọi thẳng POST /api/swipes vào server Next.js (local IP LAN hoặc Vercel HTTPS).
 *  - Dùng FreeRTOS Task + Queue ở Core 0 để gửi HTTP song song: barie mở/đóng tức thì,
 *    không bao giờ bị khựng dù mạng Wi-Fi chậm.
 *  - Tự tạo UUID v4 bằng esp_random() và retry tối đa 3 lần (1s, 2s, 4s) giữ nguyên id chống ghi trùng.
 *
 * Thư viện / board cần cài trong Arduino IDE:
 *  - Board: esp32 (by Espressif Systems, dùng LEDC phần cứng gốc 50Hz / 14-bit cho Servo)
 *  - MFRC522 (by GithubCommunity)
 *  - Adafruit NeoPixel (nếu bật USE_WS2812B = 1)
 */

#include <WiFi.h>
#include <WiFiClient.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <SPI.h>
#include <MFRC522.h>
#include <esp_system.h>

// ===================== CẤU HÌNH WI-FI & API (CẦN ĐIỀN) =====================
const char* WIFI_SSID      = "Tang2";                  // ESP32 chỉ hỗ trợ Wi-Fi 2.4GHz
const char* WIFI_PASS      = "oanhvinh";
// Khi test với máy tính chạy `npm run dev`: dùng IP LAN của máy (không dùng localhost)
// Khi deploy Vercel: đổi thành "https://<domain-vercel>/api/swipes"
const char* API_URL        = "http://192.168.1.9:3000/api/swipes";
const char* DEVICE_API_KEY = "";                                 // Tùy chọn: khớp DEVICE_API_KEY trong .env.local

// ===================== CẤU HÌNH PHẦN CỨNG =====================
#define USE_WS2812B       1    // 1: dùng vòng LED WS2812B 12 bóng
#define USE_IR_SENSOR     1    // 1: dùng 1 kênh thanh IR dò line ở GPIO 33
#define IR_ACTIVE_LOW     1    // 1: module xuất LOW khi có xe; 0: xuất HIGH
#define USE_TOGGLE_BUTTON 1    // 1: nút nhấn tạm (nhấn đổi IN <-> OUT)
                               // 0: công tắc gạt (LOW = OUT, HIGH = IN)

#define PARKING_ID        "c5"
#define GATE_ID           "c5-main"

// Sức chứa bãi xe demo trên vòng LED (khớp 12 bóng WS2812B)
const int TOTAL_SLOTS = 12;

// Ngưỡng thời gian (ms)
const unsigned long SWIPE_COOLDOWN_MS   = 1500;
const unsigned long DEBOUNCE_MS         = 50;
const unsigned long GATE_OPEN_MAX_MS    = 6000;
const unsigned long GATE_CLEAR_DELAY    = 600;
const unsigned long NO_IR_HOLD_MS       = 2500;
const unsigned long WIFI_RETRY_MS       = 10000;
const uint32_t      HTTP_TIMEOUT_MS     = 6000;

// Cấu hình Servo SG90/9g bằng LEDC phần cứng gốc (50Hz / 14-bit, tránh bug ESP32Servo 6.0 + core 4.0)
const uint32_t SERVO_PWM_FREQ_HZ   = 50;     // Chuẩn RC servo: 50 Hz (chu kỳ 20 ms = 20000 µs)
const uint32_t SERVO_PERIOD_US     = 20000;
const uint8_t  SERVO_PWM_RES_BITS  = 14;     // Max chuẩn phần cứng ESP32-S3 LEDC (1.22 µs/tick)
const uint32_t SERVO_PWM_MAX_TICKS = (1UL << SERVO_PWM_RES_BITS); // 16384 ticks
const int      SERVO_MIN_US        = 500;    // Xung min (0°)
const int      SERVO_MAX_US        = 2400;   // Xung max (180°)

// Giới hạn dải góc an toàn (không ép sát biên cơ khí 0° / 180° gây kêu tách tách)
const int SERVO_SAFE_MIN_DEG = 20;
const int SERVO_SAFE_MAX_DEG = 160;
const int GATE_CLOSED_ANGLE  = 60;
const int GATE_CENTER_ANGLE  = 90;
const int GATE_OPEN_ANGLE    = 120;

// ===================== SƠ ĐỒ CHÂN (TỰ CHỌN THEO CHIP) =====================
#if defined(CONFIG_IDF_TARGET_ESP32S3)
// ESP32-S3-N16R8 theo docs/cau-hinh-phan-cung.md
// Tránh strapping (0, 3, 45, 46), USB (19, 20), UART0 (43, 44), Flash/PSRAM (26-37) và (4, 5)
// RC522 (cấp nguồn 3V3 - KHÔNG cấp 5V) - chân FSPI chuẩn
const uint8_t PIN_SCK      = 12;   // RC522 SCK
const uint8_t PIN_MISO     = 13;   // RC522 MISO
const uint8_t PIN_MOSI     = 11;   // RC522 MOSI
const uint8_t PIN_SS       = 10;   // RC522 SDA (SS)
const uint8_t PIN_RST      = 9;    // RC522 RST

const uint8_t PIN_MODE     = 1;    // Công tắc / nút Vào-Ra (INPUT_PULLUP)
const uint8_t PIN_IR       = 2;    // OUT3 thanh IR dò line (khuyên cấp 3V3 cho module IR)
const uint8_t PIN_LED_OK   = 6;    // LED Xanh (+ trở 220Ω)
const uint8_t PIN_LED_ERR  = 7;    // LED Đỏ (+ trở 220Ω)
const uint8_t PIN_SERVO    = 15;   // Tín hiệu Servo SG90 (dây Cam; nguồn 5V ngoài chung GND)
#if USE_WS2812B
const uint8_t PIN_BUZZER   = 18;   // Còi Buzzer (+) cấu hình mở rộng đi kèm WS2812B
#else
const uint8_t PIN_BUZZER   = 16;   // Còi Buzzer (+) cấu hình cơ bản
#endif
const uint8_t PIN_RING_DEF = 17;   // DIN vòng LED WS2812B (qua trở 330Ω; nguồn 5V ngoài chung GND)
#else
// ESP32 DevKit (30 / 38 chân)
// RC522 (cấp nguồn 3V3 - KHÔNG cấp 5V)
const uint8_t PIN_SCK      = 18;   // RC522 SCK
const uint8_t PIN_MISO     = 19;   // RC522 MISO
const uint8_t PIN_MOSI     = 23;   // RC522 MOSI
const uint8_t PIN_SS       = 5;    // RC522 SDA (SS)
const uint8_t PIN_RST      = 22;   // RC522 RST

const uint8_t PIN_MODE     = 13;   // Công tắc / nút Vào-Ra (INPUT_PULLUP)
const uint8_t PIN_IR       = 33;   // OUT cảm biến IR (khuyên cấp 3V3 cho module IR)
const uint8_t PIN_LED_OK   = 25;   // LED Xanh (+ trở 220Ω)
const uint8_t PIN_LED_ERR  = 26;   // LED Đỏ (+ trở 220Ω)
const uint8_t PIN_SERVO    = 32;   // Tín hiệu Servo 9g (GPIO sạch, tránh 14 xuất PWM khi boot, tránh 34-39 input-only, 6-11 flash, 0/2/12/15 strapping)
const uint8_t PIN_BUZZER   = 16;   // Buzzer (kích mức HIGH)
const uint8_t PIN_RING_DEF = 27;   // DIN vòng LED WS2812B (nguồn 5V chung GND)
#endif

#if USE_WS2812B
  #include <Adafruit_NeoPixel.h>
  const uint8_t PIN_RING     = PIN_RING_DEF;
  const uint8_t RING_LEDS    = 12;
  const uint8_t RING_BRIGHT  = 30; // Giữ thấp tránh sụt nguồn gây Brownout Reset
  Adafruit_NeoPixel ring(RING_LEDS, PIN_RING, NEO_GRB + NEO_KHZ800);
#endif

// ===================== KIỂU DỮ LIỆU & BIẾN TOÀN CỤC =====================
enum Direction : uint8_t { DIR_IN = 0, DIR_OUT = 1 };

struct SwipeJob {
  char id[37];
  char uid[21];
  uint8_t direction;
};

MFRC522 rfid(PIN_SS, PIN_RST);
QueueHandle_t swipeQueue = nullptr;
bool servoReady = false;

Direction currentDir = DIR_IN;
int currentCars = 0;

bool lastRawButton = HIGH;
bool stableButton  = HIGH;
unsigned long lastDebounceMs = 0;

char lastUid[21] = "";
unsigned long lastSwipeMs = 0;

enum GateState : uint8_t { GATE_IDLE, GATE_WAIT_CAR, GATE_WAIT_CLEAR };
GateState gateState = GATE_IDLE;
unsigned long gateStateMs = 0;
unsigned long gateClearSinceMs = 0;
bool gateClearTimerRunning = false;

const char* dirToUpper(Direction d) { return (d == DIR_IN) ? "IN" : "OUT"; }
const char* dirToLower(Direction d) { return (d == DIR_IN) ? "in" : "out"; }

// ===================== TẠO UUID V4 (IDEMPOTENT CHO SUPABASE) =====================
void generateUuidV4(char* out, size_t outSize) {
  uint8_t b[16];
  for (int i = 0; i < 16; i += 4) {
    uint32_t r = esp_random();
    b[i]     = (uint8_t)(r & 0xFF);
    b[i + 1] = (uint8_t)((r >> 8) & 0xFF);
    b[i + 2] = (uint8_t)((r >> 16) & 0xFF);
    b[i + 3] = (uint8_t)((r >> 24) & 0xFF);
  }
  b[6] = (b[6] & 0x0F) | 0x40; // version 4
  b[8] = (b[8] & 0x3F) | 0x80; // variant 10
  snprintf(
    out, outSize,
    "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
    b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7],
    b[8], b[9], b[10], b[11], b[12], b[13], b[14], b[15]
  );
}

// ===================== PHẦN CỨNG =====================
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
    if (i + 1 < count) delay(offMs);
  }
}

#if USE_WS2812B
void ringFill(uint8_t r, uint8_t g, uint8_t b) {
  uint32_t color = ring.Color(r, g, b);
  for (uint8_t i = 0; i < RING_LEDS; i++) ring.setPixelColor(i, color);
  ring.show();
}

void updateRingCapacity() {
  int freeSlots = TOTAL_SLOTS - currentCars;
  if (freeSlots <= 0) {
    ringFill(255, 0, 0);
    return;
  }
  int greenCount = (int)((long)freeSlots * RING_LEDS / TOTAL_SLOTS);
  if (greenCount == 0) greenCount = 1;
  for (uint8_t i = 0; i < RING_LEDS; i++) {
    ring.setPixelColor(i, i < greenCount ? ring.Color(0, 220, 0) : ring.Color(40, 0, 0));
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

// ===================== ĐIỀU KHIỂN SERVO 9G (LEDC 50HZ / 14-BIT) =====================
uint32_t servoUsToDuty(int pulseUs) {
  int clampedUs = constrain(pulseUs, SERVO_MIN_US, SERVO_MAX_US);
  // 50 Hz (20000 µs), 14-bit (16384 ticks): 1500 µs -> 1228 ticks (~7.50% duty)
  return (uint32_t)(((uint64_t)clampedUs * SERVO_PWM_MAX_TICKS) / SERVO_PERIOD_US);
}

int servoAngleToUs(int angleDeg) {
  int safeDeg = constrain(angleDeg, SERVO_SAFE_MIN_DEG, SERVO_SAFE_MAX_DEG);
  return map(safeDeg, 0, 180, SERVO_MIN_US, SERVO_MAX_US);
}

void writeServoAngle(int angleDeg) {
  if (!servoReady) return;
  int safeDeg = constrain(angleDeg, SERVO_SAFE_MIN_DEG, SERVO_SAFE_MAX_DEG);
  int pulseUs = servoAngleToUs(safeDeg);
  uint32_t duty = servoUsToDuty(pulseUs);
  ledcWrite(PIN_SERVO, duty);
}

void openGate() {
  writeServoAngle(GATE_OPEN_ANGLE);
  gateState = GATE_WAIT_CAR;
  gateStateMs = millis();
  gateClearTimerRunning = false;
}

void closeGate() {
  writeServoAngle(GATE_CLOSED_ANGLE);
  gateState = GATE_IDLE;
  gateClearTimerRunning = false;
  setStatusLeds(false, false);
#if USE_WS2812B
  updateRingCapacity();
#endif
}

// ===================== GỬI HTTP BẤT ĐỒNG BỘ TRÊN CORE 0 =====================
bool isWifiConfigured() {
  return WIFI_SSID[0] != '\0' && strcmp(WIFI_SSID, "TEN_WIFI_2.4GHZ") != 0;
}

void ensureWifiConnected(bool& warnedNotConfigured, unsigned long& lastAttemptMs) {
  if (!isWifiConfigured()) {
    if (!warnedNotConfigured) {
      warnedNotConfigured = true;
      Serial.println(F("[Wi-Fi] Chua dien WIFI_SSID/WIFI_PASS -> chay offline, chua gui API."));
    }
    return;
  }

  if (WiFi.status() == WL_CONNECTED) return;

  unsigned long now = millis();
  if (lastAttemptMs != 0 && (now - lastAttemptMs) < WIFI_RETRY_MS) return;
  lastAttemptMs = now;

  Serial.print(F("[Wi-Fi] Dang ket noi toi "));
  Serial.println(WIFI_SSID);
  WiFi.disconnect(false);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  unsigned long waitStart = millis();
  while (WiFi.status() != WL_CONNECTED && (millis() - waitStart) < 8000) {
    vTaskDelay(pdMS_TO_TICKS(250));
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print(F("[Wi-Fi] Da ket noi! IP="));
    Serial.println(WiFi.localIP());
  } else {
    Serial.println(F("[Wi-Fi] Chua ket noi duoc, se thu lai sau 10s (luu y Wi-Fi phai la 2.4GHz)."));
  }
}

void sendSwipeHttpWithRetry(const SwipeJob& job) {
  if (!isWifiConfigured()) return;

  char payload[220];
  snprintf(
    payload, sizeof(payload),
    "{\"id\":\"%s\",\"parkingId\":\"%s\",\"gateId\":\"%s\",\"direction\":\"%s\",\"source\":\"device\"}",
    job.id, PARKING_ID, GATE_ID, dirToLower((Direction)job.direction)
  );

  const uint32_t retryDelaysMs[3] = { 1000, 2000, 4000 };
  const bool useHttps = strncmp(API_URL, "https://", 8) == 0;

  for (int attempt = 0; attempt <= 3; attempt++) {
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println(F("[HTTP] Mat Wi-Fi, cho ket noi lai..."));
      vTaskDelay(pdMS_TO_TICKS(attempt < 3 ? retryDelaysMs[attempt] : 0));
      continue;
    }

    HTTPClient http;
    WiFiClient plainClient;
    WiFiClientSecure secureClient;
    bool began = false;

    if (useHttps) {
      secureClient.setInsecure(); // Phù hợp khi demo Vercel HTTPS không nạp CA bundle
      began = http.begin(secureClient, API_URL);
    } else {
      began = http.begin(plainClient, API_URL);
    }

    if (!began) {
      Serial.println(F("[HTTP] Khong khoi tao duoc ket noi (kiem tra API_URL)."));
      return;
    }

    http.setTimeout(HTTP_TIMEOUT_MS);
    http.addHeader("Content-Type", "application/json");
    if (DEVICE_API_KEY[0] != '\0') {
      http.addHeader("x-device-key", DEVICE_API_KEY);
    }

    int code = http.POST((uint8_t*)payload, strlen(payload));
    String resp = (code > 0) ? http.getString() : String("");
    http.end();

    if (code >= 200 && code < 300) {
      Serial.printf("[HTTP OK %d] %s | %s | UID=%s | id=%s\n",
                    code, dirToUpper((Direction)job.direction), GATE_ID, job.uid, job.id);
      return;
    }

    if (code >= 400 && code < 500) {
      Serial.printf("[HTTP LOI %d - khong retry] %s\n", code, resp.c_str());
      return;
    }

    if (code > 0) {
      Serial.printf("[HTTP %d] %s\n", code, resp.c_str());
    } else {
      Serial.printf("[HTTP LOI] code=%d (%s)\n", code, http.errorToString(code).c_str());
    }

    if (attempt < 3) {
      Serial.printf("[HTTP] Thu lai sau %lus...\n", (unsigned long)(retryDelaysMs[attempt] / 1000));
      vTaskDelay(pdMS_TO_TICKS(retryDelaysMs[attempt]));
    }
  }

  Serial.printf("[HTTP] Bo cuoc sau 4 lan thu cho id=%s\n", job.id);
}

void networkTask(void* /*param*/) {
  bool warnedNotConfigured = false;
  unsigned long lastAttemptMs = 0;
  SwipeJob job;

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);

  for (;;) {
    ensureWifiConnected(warnedNotConfigured, lastAttemptMs);

    if (xQueueReceive(swipeQueue, &job, pdMS_TO_TICKS(300)) == pdTRUE) {
      sendSwipeHttpWithRetry(job);
    }
  }
}

// ===================== LOG & NGHIỆP VỤ QUẸT THẺ =====================
void emitSwipeJson(const char* uid, Direction dir, bool accepted, const char* reason, const char* uuid) {
  int freeSlots = max(0, TOTAL_SLOTS - currentCars);
  Serial.printf(
    "{\"event\":\"swipe\",\"id\":\"%s\",\"parking\":\"%s\",\"gate\":\"%s\",\"uid\":\"%s\",\"direction\":\"%s\",\"accepted\":%s",
    uuid, PARKING_ID, GATE_ID, uid, dirToUpper(dir), accepted ? "true" : "false"
  );
  if (reason && reason[0] != '\0') Serial.printf(",\"reason\":\"%s\"", reason);
  Serial.printf(",\"cars\":%d,\"free\":%d,\"total\":%d}\n", currentCars, freeSlots, TOTAL_SLOTS);
}

void printStatus() {
  int freeSlots = TOTAL_SLOTS - currentCars;
  Serial.printf("[STATUS] mode=%s cars=%d/%d free=%d ir=%s wifi=%s ip=%s api=%s\n",
                dirToUpper(currentDir),
                currentCars, TOTAL_SLOTS, freeSlots,
                isIrBlocked() ? "BLOCKED" : "CLEAR",
                WiFi.status() == WL_CONNECTED ? "CONNECTED" : "DISCONNECTED",
                WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString().c_str() : "-",
                API_URL);
}

void enqueueSwipe(const char* uuid, const char* uid, Direction dir) {
  if (!swipeQueue) return;
  SwipeJob job;
  strncpy(job.id, uuid, sizeof(job.id) - 1);
  job.id[sizeof(job.id) - 1] = '\0';
  strncpy(job.uid, uid, sizeof(job.uid) - 1);
  job.uid[sizeof(job.uid) - 1] = '\0';
  job.direction = (uint8_t)dir;
  if (xQueueSend(swipeQueue, &job, 0) != pdTRUE) {
    Serial.println(F("[QUEUE] Hang doi day, khong xep duoc luot quet."));
  }
}

void processSwipe(const char* uid) {
  unsigned long now = millis();
  if (strcmp(uid, lastUid) == 0 && (now - lastSwipeMs) < SWIPE_COOLDOWN_MS) return;
  strncpy(lastUid, uid, sizeof(lastUid) - 1);
  lastUid[sizeof(lastUid) - 1] = '\0';
  lastSwipeMs = now;

  char uuid[37];
  generateUuidV4(uuid, sizeof(uuid));

  if (gateState != GATE_IDLE) {
    setStatusLeds(false, true);
    beepTimes(2, 70, 60);
    emitSwipeJson(uid, currentDir, false, "GATE_BUSY", uuid);
    return;
  }

  if (currentDir == DIR_IN) {
    if (currentCars >= TOTAL_SLOTS) {
      setStatusLeds(false, true);
#if USE_WS2812B
      ringFlash(255, 0, 0, 2);
#endif
      beepTimes(3, 100, 80);
      emitSwipeJson(uid, DIR_IN, false, "FULL", uuid);
      setStatusLeds(false, false);
      return;
    }

    currentCars++;
    setStatusLeds(true, false);
    beepTimes(1, 100, 0);
#if USE_WS2812B
    ringFlash(0, 120, 255, 1);
#endif
    emitSwipeJson(uid, DIR_IN, true, "", uuid);
    enqueueSwipe(uuid, uid, DIR_IN);
    openGate();
  } else {
    if (currentCars <= 0) {
      setStatusLeds(false, true);
#if USE_WS2812B
      ringFlash(255, 0, 0, 2);
#endif
      beepTimes(3, 80, 70);
      emitSwipeJson(uid, DIR_OUT, false, "EMPTY", uuid);
      setStatusLeds(false, false);
      return;
    }

    currentCars--;
    setStatusLeds(true, false);
    beepTimes(1, 100, 0);
#if USE_WS2812B
    ringFlash(255, 180, 0, 1);
#endif
    emitSwipeJson(uid, DIR_OUT, true, "", uuid);
    enqueueSwipe(uuid, uid, DIR_OUT);
    openGate();
  }
}

void formatUid(const MFRC522::Uid& uid, char* out, size_t outSize) {
  static const char hex[] = "0123456789ABCDEF";
  size_t pos = 0;
  for (byte i = 0; i < uid.size && (pos + 2) < outSize; i++) {
    uint8_t b = uid.uidByte[i];
    out[pos++] = hex[(b >> 4) & 0x0F];
    out[pos++] = hex[b & 0x0F];
  }
  out[pos] = '\0';
}

// ===================== ĐỌC NÚT, BARIE & SERIAL TEST =====================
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
      currentDir = (currentDir == DIR_IN) ? DIR_OUT : DIR_IN;
      beepTimes(1, 40, 0);
      Serial.printf("[MODE] %s\n", dirToUpper(currentDir));
    }
#else
    currentDir = (stableButton == LOW) ? DIR_OUT : DIR_IN;
    Serial.printf("[MODE] %s\n", dirToUpper(currentDir));
#endif
  }
}

void updateGateState() {
  if (gateState == GATE_IDLE) return;
  unsigned long elapsed = millis() - gateStateMs;

#if USE_IR_SENSOR
  switch (gateState) {
    case GATE_WAIT_CAR:
      if (isIrBlocked()) {
        gateState = GATE_WAIT_CLEAR;
        gateStateMs = millis();
        gateClearTimerRunning = false;
      } else if (elapsed >= GATE_OPEN_MAX_MS) {
        closeGate();
      }
      break;

    case GATE_WAIT_CLEAR:
      if (isIrBlocked()) {
        gateClearTimerRunning = false;
        if (elapsed >= GATE_OPEN_MAX_MS) closeGate();
      } else {
        if (!gateClearTimerRunning) {
          gateClearTimerRunning = true;
          gateClearSinceMs = millis();
        } else if ((millis() - gateClearSinceMs) >= GATE_CLEAR_DELAY) {
          closeGate();
        }
      }
      break;

    default:
      break;
  }
#else
  if (elapsed >= NO_IR_HOLD_MS) closeGate();
#endif
}

void handleSerialCommands() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    switch (c) {
      case 'i': case 'I':
        currentDir = DIR_IN;
        Serial.println(F("[MODE] IN"));
        break;
      case 'o': case 'O':
        currentDir = DIR_OUT;
        Serial.println(F("[MODE] OUT"));
        break;
      case 't': case 'T':
        processSwipe("TEST0001");
        break;
      case 'r': case 'R':
        currentCars = 0;
        closeGate();
        Serial.println(F("[RESET] cars=0"));
        break;
      case 'w': case 'W':
        Serial.printf("[WI-FI] status=%s ip=%s rssi=%d dBm\n",
                      WiFi.status() == WL_CONNECTED ? "CONNECTED" : "DISCONNECTED",
                      WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString().c_str() : "-",
                      WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0);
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
  delay(200);

  pinMode(PIN_MODE, INPUT_PULLUP);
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

  servoReady = ledcAttach(PIN_SERVO, SERVO_PWM_FREQ_HZ, SERVO_PWM_RES_BITS);
  if (servoReady) {
    writeServoAngle(GATE_CLOSED_ANGLE);
    Serial.printf("[SERVO] LEDC OK: GPIO=%u freq=%luHz res=%u-bit\n",
                  PIN_SERVO, (unsigned long)SERVO_PWM_FREQ_HZ, SERVO_PWM_RES_BITS);
  } else {
    Serial.printf("[SERVO] LOI: Khong attach duoc LEDC tren GPIO %u!\n", PIN_SERVO);
  }

  SPI.begin(PIN_SCK, PIN_MISO, PIN_MOSI, PIN_SS);
  rfid.PCD_Init();

#if USE_WS2812B
  ring.begin();
  ring.setBrightness(RING_BRIGHT);
  updateRingCapacity();
#endif

  swipeQueue = xQueueCreate(16, sizeof(SwipeJob));
  xTaskCreatePinnedToCore(networkTask, "parkhust_net", 8192, nullptr, 1, nullptr, 0);

  beepTimes(1, 80, 0);
#if defined(CONFIG_IDF_TARGET_ESP32S3)
  Serial.println(F("[READY] ParkHust Gate ESP32-S3"));
#else
  Serial.println(F("[READY] ParkHust Gate ESP32 DevKit"));
#endif
  Serial.println(F("Lenh test Serial: i=IN | o=OUT | t=quet gia lap | r=reset | w=Wi-Fi | ?=trang thai"));
  printStatus();
}

void loop() {
  updateModeInput();
  updateGateState();
  handleSerialCommands();

  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) {
    return;
  }

  char uidBuf[21];
  formatUid(rfid.uid, uidBuf, sizeof(uidBuf));
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  processSwipe(uidBuf);
}
