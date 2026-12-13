// Chức năng 1 – Bản đồ tổng quan: dòng giờ cập nhật dữ liệu.

type LastUpdatedProps = {
  time: string;
};

export function LastUpdated({ time }: LastUpdatedProps) {
  return (
    <span className="rounded-md bg-white/90 px-2 py-1 text-xs text-muted-foreground shadow-sm">
      Cập nhật {time}
    </span>
  );
}
