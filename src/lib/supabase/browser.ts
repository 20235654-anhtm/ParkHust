// Chức năng 1, 2 – Trình duyệt nghe tin "số chỗ vừa đổi". Chỉ dùng khóa công khai, không đọc database.

import { createClient } from "@supabase/supabase-js";

import { PARKINGS_CHANGED_EVENT, PARKINGS_CHANNEL } from "@/lib/supabase/channel";

/** Gọi onChange khi có lượt quẹt mới, và mỗi lần kết nối xong để bù tin bị lỡ. Trả về hàm ngừng nghe. */
export function listenParkingsChanged(onChange: () => void): () => void {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !publicKey) return () => {};

  const client = createClient(url, publicKey, { auth: { persistSession: false } });
  client
    .channel(PARKINGS_CHANNEL)
    .on("broadcast", { event: PARKINGS_CHANGED_EVENT }, onChange)
    .subscribe((status) => {
      if (status === "SUBSCRIBED") onChange();
    });
  return () => void client.removeAllChannels();
}
