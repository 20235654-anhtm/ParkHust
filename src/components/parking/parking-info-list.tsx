// Chức năng 2 – Chi tiết nhà xe: danh sách thông tin (giá vé, giờ mở cửa, loại xe, đi bộ).

import { WalkTimeLabel } from "@/components/directions/walk-time-label";

type ParkingInfoListProps = {
  price: string;
  hours: string;
  vehicles: string;
  buildingName: string | null;
  walk: { minutes: number; meters: number };
};

export function ParkingInfoList({
  price,
  hours,
  vehicles,
  buildingName,
  walk,
}: ParkingInfoListProps) {
  const rows = [
    { label: "Giá vé", value: price },
    { label: "Mở cửa", value: hours },
    { label: "Nhận xe", value: vehicles },
  ];

  return (
    <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
      {buildingName && (
        <div className="contents">
          <dt className="text-muted-foreground">Đi bộ đến {buildingName}</dt>
          <dd>
            <WalkTimeLabel minutes={walk.minutes} meters={walk.meters} />
          </dd>
        </div>
      )}
    </dl>
  );
}
