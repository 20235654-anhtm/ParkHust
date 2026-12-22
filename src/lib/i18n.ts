// Dùng chung – Từ điển và hàm định dạng đa ngôn ngữ: Tiếng Việt (vi), Tiếng Nhật (ja), Tiếng Anh (en).

import type { DemoScreenState } from "@/lib/demo-state";
import type { ParkingStatus } from "@/lib/status";

export type Locale = "vi" | "ja" | "en";

export const LOCALE_OPTIONS: {
  id: Locale;
  shortLabel: string;
  nativeName: string;
}[] = [
  { id: "vi", shortLabel: "VI", nativeName: "Tiếng Việt" },
  { id: "ja", shortLabel: "JA", nativeName: "日本語" },
  { id: "en", shortLabel: "EN", nativeName: "English" },
];

type TranslationBundle = {
  topBar: {
    toBuilding: string;
    placeholder: string;
    ariaSelected: (name: string) => string;
    ariaPick: string;
  };
  buildingPicker: {
    srTitle: string;
    back: string;
    searchPlaceholder: string;
    clearSelection: string;
    empty: string;
    favorites: string;
    blockC: string;
    blockD: string;
    others: string;
    tqbName: string;
    favAdd: (name: string) => string;
    favRemove: (name: string) => string;
  };
  demo: {
    buttonLabel: string;
    title: string;
    badge: string;
    subtitle: string;
    states: Record<DemoScreenState, { label: string; description: string }>;
  };
  language: {
    buttonAria: string;
    title: string;
  };
  emptyNoBuilding: {
    title: string;
    description: string;
    action: string;
  };
  errorRecommendation: {
    title: string;
    description: (time: string) => string;
  };
  errorLocation: {
    title: string;
    description: string;
  };
  common: {
    retry: string;
    skip: string;
    back: string;
    close: string;
    prediction: string;
    minutes: string;
    walk: string;
    minuteShort: string;
  };
  legend: {
    button: string;
    freeNumberHint: string;
    motorbike: string;
    bicycle: string;
    selectedBuilding: string;
    savedBuilding: string;
    mapAttribution: string;
  };
  recommendation: {
    nearHeading: string;
    sortedHint: string;
    allFull: string;
    bestMatch: string;
    otherOptions: string;
    parkedLabel: (occupied: number) => string;
    freeSpotsLabel: (free: number) => string;
  };
  preview: {
    parkedPrefix: string;
    vehicleUnit: string;
    freePrefix: string;
    freeSuffix: string;
    walkTo: (building: string) => string;
    viewDetail: string;
  };
  detail: {
    capacityTitle: string;
    parked: (occupied: number) => string;
    inflowTitle: string;
    inflowWindow: string;
    swipeInLabel: string;
    inflowValue: (count: number) => string;
    queueTitle: string;
    latestReport: string;
    reportsIn5Min: string;
    price: string;
    hours: string;
    vehicles: string;
    walkTo: (building: string) => string;
    walkValue: (minutes: number, meters: number) => string;
    directionsToBuilding: (building: string) => string;
    directionsDefault: string;
  };
  report: {
    header: (parkingName: string) => string;
    dismiss: string;
    q1: (parkingName: string) => string;
    q1Hint: string;
    under5: string;
    under5Sub: string;
    over5: string;
    over5Sub: string;
    q2: (parkingName: string) => string;
    q2Hint: string;
    ranges: Record<Exclude<ParkingStatus, "full">, string>;
    thanksToast: string;
  };
  directions: {
    from: string;
    to: string;
    buildingPrefix: (name: string) => string;
    totalMinutes: (minutes: number) => string;
    myLocation: string;
    rideLine: (minutes: number) => string;
    outsideCampus: string;
    walkLine: (buildingName: string | null, minutes: number) => string;
    stepRide: (parkingName: string) => string;
    stepWalk: (buildingLabel: string) => string;
    finish: string;
    buttonAria: (parkingName: string) => string;
    buttonTitle: string;
  };
  liveToast: {
    inTitle: (parkingName: string, delta: number) => string;
    outTitle: (parkingName: string, delta: number) => string;
    description: (occupied: number, free: number, total: number) => string;
  };
  marker: {
    hoverFull: (name: string) => string;
    hoverInfo: (name: string, statusLabel: string, free: number) => string;
    selectedBuilding: (name: string) => string;
    selectBuilding: (name: string) => string;
  };
};

export const MESSAGES: Record<Locale, TranslationBundle> = {
  vi: {
    topBar: {
      toBuilding: "Đến tòa",
      placeholder: "Bạn học ở tòa nào?",
      ariaSelected: (name) => `Đang chọn tòa ${name}, chạm để đổi`,
      ariaPick: "Chọn tòa học",
    },
    buildingPicker: {
      srTitle: "Chọn tòa học",
      back: "Quay lại",
      searchPlaceholder: "Tìm tòa học (VD: D8, C7, TQB)...",
      clearSelection: "Bỏ chọn",
      empty: "Không tìm thấy tòa học phù hợp.",
      favorites: "Yêu thích",
      blockC: "Dãy nhà C",
      blockD: "Dãy nhà D",
      others: "Khác",
      tqbName: "Thư viện TQB",
      favAdd: (name) => `Thêm ${name} vào yêu thích`,
      favRemove: (name) => `Bỏ yêu thích ${name}`,
    },
    demo: {
      buttonLabel: "Mở bảng chế độ demo",
      title: "Chế độ Demo",
      badge: "Test",
      subtitle: "Chọn kịch bản để chuyển nhanh trạng thái dữ liệu.",
      states: {
        default: {
          label: "Mặc định",
          description: "Trạng thái ban đầu khi mở web, chưa chọn tòa học để tự chọn.",
        },
        "rush-hour": {
          label: "Giờ cao điểm",
          description: "C7 hết chỗ, D3 – D5 còn 1 chỗ, C5 còn 172 chỗ (Thoáng). Reset mỗi lần bật.",
        },
        "after-parking": {
          label: "Sau khi gửi xe",
          description: "Hiện pop-up hỏi tình trạng hàng chờ của nhà xe vừa gửi.",
        },
      },
    },
    language: {
      buttonAria: "Đổi ngôn ngữ",
      title: "Ngôn ngữ",
    },
    emptyNoBuilding: {
      title: "Bạn học ở tòa nào?",
      description: "Chọn tòa để nhận đề xuất nhà xe phù hợp.",
      action: "Chọn tòa học",
    },
    errorRecommendation: {
      title: "Không cập nhật được dữ liệu.",
      description: (time) => `Đang hiện dữ liệu lúc ${time}.`,
    },
    errorLocation: {
      title: "Không lấy được vị trí.",
      description: "Bật định vị hoặc chọn điểm xuất phát trên bản đồ.",
    },
    common: {
      retry: "Thử lại",
      skip: "Bỏ qua",
      back: "Quay lại",
      close: "Đóng",
      prediction: "Dự đoán",
      minutes: "phút",
      walk: "Đi bộ",
      minuteShort: "phút",
    },
    legend: {
      button: "Chú thích",
      freeNumberHint: "Số trên bản đồ = số chỗ trống",
      motorbike: "Xe máy",
      bicycle: "Xe đạp",
      selectedBuilding: "Tòa đang chọn",
      savedBuilding: "Tòa đã lưu, chạm để chọn",
      mapAttribution: "Bản đồ ©",
    },
    recommendation: {
      nearHeading: "Nhà xe gần",
      sortedHint: "Xếp theo độ phù hợp",
      allFull: "Hiện tất cả các nhà xe đều hết chỗ.",
      bestMatch: "Phù hợp nhất",
      otherOptions: "Các lựa chọn khác",
      parkedLabel: (occupied) => `· Đang gửi ${occupied} xe`,
      freeSpotsLabel: (free) => `· Còn ${free} chỗ`,
    },
    preview: {
      parkedPrefix: "Đang gửi:",
      vehicleUnit: "xe",
      freePrefix: "Còn",
      freeSuffix: "chỗ",
      walkTo: (building) => `Đi bộ đến ${building}`,
      viewDetail: "Xem chi tiết",
    },
    detail: {
      capacityTitle: "Chỗ trống",
      parked: (occupied) => `Đang gửi: ${occupied} xe`,
      inflowTitle: "Lưu lượng vào cổng",
      inflowWindow: "120s gần nhất",
      swipeInLabel: "Số xe quẹt thẻ vào",
      inflowValue: (count) => `${count} xe / 2 phút`,
      queueTitle: "Tình hình hàng chờ",
      latestReport: "Báo cáo gần nhất",
      reportsIn5Min: "Số báo cáo trong 5 phút gần nhất",
      price: "Giá vé",
      hours: "Mở cửa",
      vehicles: "Nhận xe",
      walkTo: (building) => `Đi bộ đến ${building}`,
      walkValue: (minutes, meters) => `${minutes} phút · ${meters} m`,
      directionsToBuilding: (building) =>
        `Chỉ đường từ nhà xe đến tòa ${building}`,
      directionsDefault: "Chỉ đường",
    },
    report: {
      header: (parkingName) => `Báo cáo nhanh · ${parkingName}`,
      dismiss: "Bỏ qua",
      q1: (parkingName) => `Bạn vừa để xe ở ${parkingName} lúc nào?`,
      q1Hint: "Giúp sinh viên khác biết hàng chờ thực tế ngay lúc này.",
      under5: "Dưới 5 phút trước",
      under5Sub: "Mới gửi xe xong",
      over5: "Trên 5 phút trước",
      over5Sub: "Để xe lâu rồi",
      q2: (parkingName) =>
        `Hàng chờ quẹt thẻ vào ${parkingName} hiện tại thế nào?`,
      q2Hint: "Chọn theo số lượng xe đang chờ ở cổng vào.",
      ranges: {
        available: "< 4 xe",
        "busy-soon": "4–10 xe",
        jammed: "> 10 xe",
      },
      thanksToast: "Cảm ơn bạn đã báo cáo",
    },
    directions: {
      from: "Từ:",
      to: "Đến:",
      buildingPrefix: (name) => `Tòa ${name}`,
      totalMinutes: (minutes) => `Tổng ${minutes} phút`,
      myLocation: "Vị trí của tôi",
      rideLine: (minutes) => `Đến nhà xe: đi xe máy ~${minutes} phút`,
      outsideCampus:
        "Bạn đang ở ngoài khu vực trường nên bản đồ chỉ hiện đoạn từ nhà xe đến tòa.",
      walkLine: (buildingName, minutes) =>
        `Từ nhà xe đến ${buildingName ?? "tòa học"}: đi bộ ${minutes} phút`,
      stepRide: (parkingName) => `Đi xe máy tới ${parkingName}`,
      stepWalk: (buildingLabel) => `Đi bộ tới ${buildingLabel}`,
      finish: "Kết thúc",
      buttonAria: (parkingName) => `Chỉ đường đến ${parkingName}`,
      buttonTitle: "Chỉ đường",
    },
    liveToast: {
      inTitle: (parkingName, delta) => `${parkingName}: +${delta} xe vào`,
      outTitle: (parkingName, delta) => `${parkingName}: ${delta} xe ra`,
      description: (occupied, free, total) =>
        `Đang gửi: ${occupied} xe · Còn ${free}/${total} chỗ`,
    },
    marker: {
      hoverFull: (name) => `${name}: Hết chỗ`,
      hoverInfo: (name, statusLabel, free) =>
        `${name}: ${statusLabel}, còn ${free} chỗ`,
      selectedBuilding: (name) => `Tòa đang chọn: ${name}`,
      selectBuilding: (name) => `Chọn tòa ${name}`,
    },
  },
  ja: {
    topBar: {
      toBuilding: "目的地",
      placeholder: "どの棟へ行きますか？",
      ariaSelected: (name) => `${name}棟を選択中（タップして変更）`,
      ariaPick: "棟を選択",
    },
    buildingPicker: {
      srTitle: "棟を選択",
      back: "戻る",
      searchPlaceholder: "棟を検索 (例: D8, C7, TQB)...",
      clearSelection: "選択解除",
      empty: "一致する棟が見つかりません。",
      favorites: "お気に入り",
      blockC: "C棟エリア",
      blockD: "D棟エリア",
      others: "その他",
      tqbName: "TQB図書館",
      favAdd: (name) => `${name}をお気に入りに追加`,
      favRemove: (name) => `${name}をお気に入りから削除`,
    },
    demo: {
      buttonLabel: "デモモードを開く",
      title: "デモモード",
      badge: "Test",
      subtitle: "シナリオを選んでデータ状態をすぐ切り替えます。",
      states: {
        default: {
          label: "デフォルト",
          description: "初期表示状態（棟は未選択でユーザーが選択可能）。",
        },
        "rush-hour": {
          label: "ピーク時",
          description: "C7満車、D3–D5残り1台、C5空き172台。選択ごとにリセット。",
        },
        "after-parking": {
          label: "駐車後",
          description: "駐車直後の待機列レポートポップアップを表示します。",
        },
      },
    },
    language: {
      buttonAria: "言語を切り替え",
      title: "言語",
    },
    emptyNoBuilding: {
      title: "どの棟で授業がありますか？",
      description: "棟を選ぶと最適な駐輪場を提案します。",
      action: "棟を選択",
    },
    errorRecommendation: {
      title: "データを更新できませんでした。",
      description: (time) => `${time} 時点のデータを表示しています。`,
    },
    errorLocation: {
      title: "現在地を取得できません。",
      description: "位置情報をオンにするか、地図から出発地を選んでください。",
    },
    common: {
      retry: "再試行",
      skip: "スキップ",
      back: "戻る",
      close: "閉じる",
      prediction: "予測",
      minutes: "分",
      walk: "徒歩",
      minuteShort: "分",
    },
    legend: {
      button: "凡例",
      freeNumberHint: "地図上の数字 = 空き台数",
      motorbike: "バイク",
      bicycle: "自転車",
      selectedBuilding: "選択中の棟",
      savedBuilding: "保存済みの棟（タップで選択）",
      mapAttribution: "地図 ©",
    },
    recommendation: {
      nearHeading: "近くの駐輪場",
      sortedHint: "おすすめ順",
      allFull: "現在すべての駐輪場が満車です。",
      bestMatch: "最適",
      otherOptions: "他の候補を見る",
      parkedLabel: (occupied) => `· 駐車中 ${occupied}台`,
      freeSpotsLabel: (free) => `· 空き ${free}台`,
    },
    preview: {
      parkedPrefix: "駐車中:",
      vehicleUnit: "台",
      freePrefix: "空き",
      freeSuffix: "台",
      walkTo: (building) => `${building}棟まで徒歩`,
      viewDetail: "詳細を見る",
    },
    detail: {
      capacityTitle: "空き状況",
      parked: (occupied) => `駐車中: ${occupied}台`,
      inflowTitle: "入庫台数",
      inflowWindow: "直近120秒",
      swipeInLabel: "カード入庫数",
      inflowValue: (count) => `${count}台 / 2分`,
      queueTitle: "待ち行列の状況",
      latestReport: "最新の報告",
      reportsIn5Min: "直近5分間の報告数",
      price: "料金",
      hours: "営業時間",
      vehicles: "対応車種",
      walkTo: (building) => `${building}棟まで徒歩`,
      walkValue: (minutes, meters) => `${minutes}分 · ${meters} m`,
      directionsToBuilding: (building) =>
        `駐輪場から${building}棟へ案内`,
      directionsDefault: "ルート案内",
    },
    report: {
      header: (parkingName) => `クイック報告 · ${parkingName}`,
      dismiss: "閉じる",
      q1: (parkingName) => `${parkingName}にいつ駐車しましたか？`,
      q1Hint: "他の学生に現在の待ち状況を共有できます。",
      under5: "5分未満前",
      under5Sub: "駐車したばかり",
      over5: "5分以上前",
      over5Sub: "少し前に駐車",
      q2: (parkingName) => `${parkingName}の入庫待ち列はどうですか？`,
      q2Hint: "入口で並んでいる台数を選んでください。",
      ranges: {
        available: "4台未満",
        "busy-soon": "4–10台",
        jammed: "10台超",
      },
      thanksToast: "ご報告ありがとうございます",
    },
    directions: {
      from: "出発:",
      to: "到着:",
      buildingPrefix: (name) => `${name}棟`,
      totalMinutes: (minutes) => `合計 ${minutes}分`,
      myLocation: "現在地",
      rideLine: (minutes) => `駐輪場まで：バイク約${minutes}分`,
      outsideCampus:
        "キャンパス外にいるため、駐輪場から棟までの徒歩ルートのみ表示します。",
      walkLine: (buildingName, minutes) =>
        `駐輪場から${buildingName ? `${buildingName}棟` : "校舎"}まで：徒歩${minutes}分`,
      stepRide: (parkingName) => `${parkingName}へバイクで移動`,
      stepWalk: (buildingLabel) => `${buildingLabel}へ徒歩で移動`,
      finish: "終了",
      buttonAria: (parkingName) => `${parkingName}へのルート案内`,
      buttonTitle: "ルート案内",
    },
    liveToast: {
      inTitle: (parkingName, delta) => `${parkingName}: +${delta}台 入庫`,
      outTitle: (parkingName, delta) => `${parkingName}: ${delta}台 出庫`,
      description: (occupied, free, total) =>
        `駐車中: ${occupied}台 · 空き ${free}/${total}台`,
    },
    marker: {
      hoverFull: (name) => `${name}: 満車`,
      hoverInfo: (name, statusLabel, free) =>
        `${name}: ${statusLabel}、空き${free}台`,
      selectedBuilding: (name) => `選択中の棟: ${name}`,
      selectBuilding: (name) => `${name}棟を選択`,
    },
  },
  en: {
    topBar: {
      toBuilding: "To building",
      placeholder: "Which building?",
      ariaSelected: (name) => `Selected building ${name}, tap to change`,
      ariaPick: "Choose building",
    },
    buildingPicker: {
      srTitle: "Choose building",
      back: "Back",
      searchPlaceholder: "Search building (e.g. D8, C7, TQB)...",
      clearSelection: "Clear",
      empty: "No matching building found.",
      favorites: "Favorites",
      blockC: "C Block",
      blockD: "D Block",
      others: "Others",
      tqbName: "TQB Library",
      favAdd: (name) => `Add ${name} to favorites`,
      favRemove: (name) => `Remove ${name} from favorites`,
    },
    demo: {
      buttonLabel: "Open demo mode menu",
      title: "Demo Mode",
      badge: "Test",
      subtitle: "Pick a scenario to switch live state.",
      states: {
        default: {
          label: "Default",
          description: "Initial view on open, no building pre-selected.",
        },
        "rush-hour": {
          label: "Rush Hour",
          description: "C7 full, D3–D5 has 1 spot left, C5 has 172 spots. Resets on click.",
        },
        "after-parking": {
          label: "After Parking",
          description: "Show the 2-step queue feedback popup right away.",
        },
      },
    },
    language: {
      buttonAria: "Switch language",
      title: "Language",
    },
    emptyNoBuilding: {
      title: "Which building are you going to?",
      description: "Pick a building to get tailored parking recommendations.",
      action: "Choose building",
    },
    errorRecommendation: {
      title: "Could not refresh data.",
      description: (time) => `Showing data from ${time}.`,
    },
    errorLocation: {
      title: "Location unavailable.",
      description: "Enable GPS or pick a starting point on the map.",
    },
    common: {
      retry: "Retry",
      skip: "Dismiss",
      back: "Back",
      close: "Close",
      prediction: "Forecast",
      minutes: "min",
      walk: "Walk",
      minuteShort: "min",
    },
    legend: {
      button: "Legend",
      freeNumberHint: "Number on map = available spots",
      motorbike: "Motorbike",
      bicycle: "Bicycle",
      selectedBuilding: "Selected building",
      savedBuilding: "Saved building, tap to select",
      mapAttribution: "Map ©",
    },
    recommendation: {
      nearHeading: "Parkings near",
      sortedHint: "Sorted by best match",
      allFull: "All parking lots are currently full.",
      bestMatch: "Best match",
      otherOptions: "Other options",
      parkedLabel: (occupied) => `· ${occupied} parked`,
      freeSpotsLabel: (free) => `· ${free} free`,
    },
    preview: {
      parkedPrefix: "Parked:",
      vehicleUnit: "",
      freePrefix: "Free",
      freeSuffix: "spots",
      walkTo: (building) => `Walk to ${building}`,
      viewDetail: "View details",
    },
    detail: {
      capacityTitle: "Availability",
      parked: (occupied) => `Parked: ${occupied} vehicles`,
      inflowTitle: "Gate inflow",
      inflowWindow: "Last 120s",
      swipeInLabel: "Vehicles swiped in",
      inflowValue: (count) => `${count} / 2 min`,
      queueTitle: "Queue status",
      latestReport: "Latest report",
      reportsIn5Min: "Reports in last 5 min",
      price: "Ticket price",
      hours: "Hours",
      vehicles: "Vehicles",
      walkTo: (building) => `Walk to ${building}`,
      walkValue: (minutes, meters) => `${minutes} min · ${meters} m`,
      directionsToBuilding: (building) =>
        `Directions from parking to ${building}`,
      directionsDefault: "Directions",
    },
    report: {
      header: (parkingName) => `Quick report · ${parkingName}`,
      dismiss: "Dismiss",
      q1: (parkingName) => `When did you park at ${parkingName}?`,
      q1Hint: "Helps others know the real-time gate queue.",
      under5: "Under 5 min ago",
      under5Sub: "Just parked",
      over5: "Over 5 min ago",
      over5Sub: "Parked earlier",
      q2: (parkingName) => `How is the entry queue at ${parkingName} right now?`,
      q2Hint: "Estimate vehicles waiting to swipe in.",
      ranges: {
        available: "< 4 bikes",
        "busy-soon": "4–10 bikes",
        jammed: "> 10 bikes",
      },
      thanksToast: "Thank you for reporting",
    },
    directions: {
      from: "From:",
      to: "To:",
      buildingPrefix: (name) => `Building ${name}`,
      totalMinutes: (minutes) => `Total ${minutes} min`,
      myLocation: "My location",
      rideLine: (minutes) => `To parking: ride ~${minutes} min`,
      outsideCampus:
        "You are outside campus, so only the walking leg from parking to building is shown.",
      walkLine: (buildingName, minutes) =>
        `From parking to ${buildingName ? `Building ${buildingName}` : "building"}: walk ${minutes} min`,
      stepRide: (parkingName) => `Ride motorbike to ${parkingName}`,
      stepWalk: (buildingLabel) => `Walk to ${buildingLabel}`,
      finish: "Finish",
      buttonAria: (parkingName) => `Directions to ${parkingName}`,
      buttonTitle: "Directions",
    },
    liveToast: {
      inTitle: (parkingName, delta) => `${parkingName}: +${delta} in`,
      outTitle: (parkingName, delta) => `${parkingName}: ${delta} out`,
      description: (occupied, free, total) =>
        `Parked: ${occupied} · Free ${free}/${total}`,
    },
    marker: {
      hoverFull: (name) => `${name}: Full`,
      hoverInfo: (name, statusLabel, free) =>
        `${name}: ${statusLabel}, ${free} free`,
      selectedBuilding: (name) => `Selected: ${name}`,
      selectBuilding: (name) => `Select ${name}`,
    },
  },
};

export function formatParkingName(name: string, locale: Locale): string {
  if (locale === "vi") return name;
  const code = name.replace(/^Nhà xe /, "");
  if (locale === "ja") return `${code} 駐輪場`;
  return `${code} Parking`;
}

export function formatPrice(lotId: string, locale: Locale): string {
  const fixed = lotId === "b1" || lotId === "b6";
  if (locale === "ja") {
    return fixed ? "1回 3,000ドン" : "3,000ドン（学生証 2,000ドン）";
  }
  if (locale === "en") {
    return fixed ? "3,000 VND / turn" : "3,000 VND (2,000 VND student ID)";
  }
  return fixed ? "3.000đ / lượt" : "3.000đ (2.000đ thẻ sinh viên)";
}

export function formatVehicles(
  vehicleTypes: readonly ("motorbike" | "bicycle")[],
  locale: Locale,
): string {
  if (locale === "vi") {
    const labels = vehicleTypes.map((t) =>
      t === "motorbike" ? "xe máy" : "xe đạp",
    );
    const joined = labels.join(", ");
    return joined.charAt(0).toUpperCase() + joined.slice(1);
  }
  if (locale === "ja") {
    return vehicleTypes
      .map((t) => (t === "motorbike" ? "バイク" : "自転車"))
      .join("・");
  }
  return vehicleTypes
    .map((t) => (t === "motorbike" ? "Motorbike" : "Bicycle"))
    .join(", ");
}

export function formatMinutesAgo(minutesAgo: number, locale: Locale): string {
  if (locale === "ja") {
    return minutesAgo < 1 ? "1分未満前" : `${minutesAgo}分前`;
  }
  if (locale === "en") {
    return minutesAgo < 1 ? "< 1 min ago" : `${minutesAgo} min ago`;
  }
  return minutesAgo < 1 ? "dưới 1 phút trước" : `${minutesAgo} phút trước`;
}

export function localizeCapacityUpdatedLabel(
  viLabel: string,
  locale: Locale,
): string {
  if (locale === "vi") return viLabel;
  if (viLabel === "Cập nhật dưới 1 phút trước") {
    return locale === "ja" ? "1分未満前に更新" : "Updated < 1 min ago";
  }
  const minMatch = viLabel.match(/^Cập nhật (\d+) phút trước$/);
  if (minMatch) {
    return locale === "ja"
      ? `${minMatch[1]}分前に更新`
      : `Updated ${minMatch[1]} min ago`;
  }
  const hrMatch = viLabel.match(/^Cập nhật (\d+) giờ trước$/);
  if (hrMatch) {
    return locale === "ja"
      ? `${hrMatch[1]}時間前に更新`
      : `Updated ${hrMatch[1]} hr ago`;
  }
  const atMatch = viLabel.match(/^Cập nhật lúc (\d{2}:\d{2})$/);
  if (atMatch) {
    return locale === "ja" ? `${atMatch[1]} 更新` : `Updated at ${atMatch[1]}`;
  }
  return locale === "ja" ? "直近更新" : "Updated recently";
}

export function formatGateSummaryLocale(
  status: ParkingStatus,
  locale: Locale,
): string {
  if (status === "full") return "";
  if (locale === "ja") {
    return status === "available"
      ? "入口空いています"
      : status === "busy-soon"
        ? "入口やや混雑"
        : "入口混雑";
  }
  if (locale === "en") {
    return status === "available"
      ? "Gate clear"
      : status === "busy-soon"
        ? "Gate busy"
        : "Gate jammed";
  }
  return status === "available"
    ? "Cổng thoáng"
    : status === "busy-soon"
      ? "Cổng đông"
      : "Cổng tắc";
}

export function formatReportNoteLocale(
  reportNote: string,
  locale: Locale,
): string {
  if (!reportNote) return "";
  if (locale === "ja") return "直近の報告あり";
  if (locale === "en") return "Recently reported";
  return reportNote;
}
