// Chức năng 2 – Chi tiết nhà xe: tình trạng từng cổng, số xe/phút và thời điểm cập nhật cổng.

import { Badge } from "@/components/ui/badge";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type GateStatusProps = {
  gates: {
    name: string;
    status: ParkingStatus;
    label: string;
    perMinute: number;
    updatedAt?: string;
  }[];
};

export function GateStatus({ gates }: GateStatusProps) {
  return (
    <ul className="flex flex-col gap-2.5">
      {gates.map((gate) => (
        <li
          key={gate.name}
          className="flex flex-wrap items-center justify-between gap-2 text-sm"
        >
          <div className="flex items-center gap-2">
            <span className="min-w-24 font-medium">{gate.name}</span>
            <Badge className={PARKING_STATUS[gate.status].badge}>
              {gate.label}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <span className="text-sm font-medium text-foreground">
              {gate.perMinute} xe/phút
            </span>
            {gate.updatedAt && <span>· lúc {gate.updatedAt}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}
