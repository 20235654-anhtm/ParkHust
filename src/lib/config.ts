// Cấu hình ngưỡng tính toán cho toàn hệ thống (theo mục 5 docs/thiet-ke-bo-cuc-man-hinh.md và docs/tong-quan.md).

export const PARKHUST_CONFIG = {
  /** Tâm bản đồ khuôn viên ĐH Bách khoa Hà Nội (HUST) */
  campusCenter: {
    lat: 21.0044,
    lng: 105.8441,
  },
  defaultZoom: 17,

  /** Giờ bắt đầu các kíp/tiết học tiêu biểu tại HUST */
  classTimes: ["06:45", "09:20", "12:30", "15:05", "17:30"] as const,

  /** Diện tích trung bình 1 xe máy/xe đạp (m²) */
  defaultBikeAreaSqm: 2.0,

  /** Ngưỡng chỗ trống */
  capacity: {
    /** Hết chỗ khi số chỗ trống <= 0 hoặc tỷ lệ trống <= 1% */
    fullFreeRatio: 0.01,
    /** Sắp hết chỗ ("Sắp tắc") khi tỷ lệ chỗ trống <= 12% */
    lowFreeRatio: 0.12,
  },

  /** Ngưỡng tính mức tắc cổng từ khoảng cách giữa các lần quẹt thẻ liên tiếp */
  gate: {
    /** Cửa sổ thời gian xét các lượt quẹt gần nhất để tính mức tắc (phút) */
    recentWindowMinutes: 4,
    /** Sau khoảng thời gian này không có quẹt thẻ mới và không có báo cáo mới -> chuyển sang Dự đoán (phút) */
    staleToPredictionMinutes: 12,
    /** Số khoảng cách quẹt tối thiểu trong cửa sổ để kết luận cổng đang xếp hàng */
    minIntervalsForJam: 4,
    /** Hệ số so với tốc độ quẹt tối đa (minHeadway ~5-6s): <= 1.38 * minHeadway -> Đang tắc */
    jamHeadwayMultiplier: 1.38,
    /** Hệ số so với tốc độ quẹt tối đa: <= 2.15 * minHeadway -> Hơi đông / Sắp tắc */
    busyHeadwayMultiplier: 2.15,
    /** Thời gian chờ ước tính tại cổng (phút) phục vụ xếp hạng đề xuất & giờ cần có mặt */
    estimatedWaitMinutes: {
      available: 1,
      "busy-soon": 3,
      jammed: 7,
      full: 99,
    },
  },

  /** Báo cáo 1 chạm của sinh viên */
  report: {
    /** Hiệu lực báo cáo 1 chạm trên hệ thống (phút) */
    validityMinutes: 15,
    /** Khoảng thời gian chuẩn mở lại web sau khi gửi xe (5–20 phút) */
    promptMinMinutes: 5,
    promptMaxMinutes: 20,
  },

  /** Vận tốc di chuyển để tính thời gian đi bộ và đi xe */
  movement: {
    /** Đi bộ trong khuôn viên: ~4.8 km/h = 80 m/phút */
    walkMetersPerMinute: 80,
    /** Đi xe máy/xe đạp tới cổng nhà xe trong khu vực quanh trường: ~18 km/h = 300 m/phút */
    rideMetersPerMinute: 300,
    /** Đệm thời gian vào tòa/lên phòng học trước giờ vào lớp (phút) */
    classBufferMinutes: 2,
  },
} as const;
