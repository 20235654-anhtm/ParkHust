// Chức năng 2 – Chi tiết nhà xe: tình trạng từng cổng (mỗi cổng một dòng).

import { Badge } from "@/components/ui/badge";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type GateStatusProps = {
  gates: {
    name: string;
    status: ParkingStatus;
    perMinute: number;
  }[];
};

export function GateStatus({ gates }: GateStatusProps) {
  return (
    <ul className="flex flex-col gap-2">
      {gates.map((gate) => (
        <li key={gate.name} className="flex items-center gap-2 text-sm">
          <span className="w-24 shrink-0">{gate.name}</span>
          <Badge className={PARKING_STATUS[gate.status].badge}>
            {PARKING_STATUS[gate.status].label}
          </Badge>
          <span className="ml-auto text-muted-foreground tabular-nums">
            {gate.perMinute} xe/phút
          </span>
        </li>
      ))}
    </ul>
  );
}
