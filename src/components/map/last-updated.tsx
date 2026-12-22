// Chức năng 1 – Bản đồ tổng quan: dòng giờ cập nhật dữ liệu.

type LastUpdatedProps = {
  time: string;
};

export function LastUpdated({ time }: LastUpdatedProps) {
  return (
    <span className="rounded-md bg-white/90 px-2.5 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
      Cập nhật {time}
    </span>
  );
}
