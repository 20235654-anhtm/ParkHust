// Server helper: chế độ demo "Giờ cao điểm" được cô lập theo từng trình duyệt bằng mốc thời gian `since`,
// không ghi đè bảng dùng chung trên Supabase để nhiều người mở web cùng lúc không ảnh hưởng nhau.

/**
 * Trả về mốc thời gian bắt đầu phiên "Giờ cao điểm" theo đồng hồ server.
 * Frontend gửi mốc `since` này lên GET /api/parkings và /api/recommendations
 * để chỉ tính các lượt quẹt thẻ / báo cáo phát sinh sau lúc trình duyệt đó bật demo.
 */
export async function activateRushHourDemo(): Promise<{
  syncedToDb: boolean;
  since: number;
}> {
  return {
    syncedToDb: false,
    since: Date.now(),
  };
}

export async function activateDefaultDemo(): Promise<void> {
  // Không cần reset state toàn cục vì mỗi trình duyệt giữ mốc demo riêng.
}
