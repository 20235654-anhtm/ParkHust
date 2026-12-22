// Chức năng 3 – Xếp ghim và nhãn tòa học trên bản đồ sao cho không đè lên huy hiệu nhà xe.
// Mọi số đo là px trên màn hình ở mức phóng hiện tại.

export type Point = { x: number; y: number };
export type PinSide = "up" | "down" | "left" | "right";
export type BuildingLabelKind = "selected" | "saved" | "other";

type Box = { left: number; right: number; top: number; bottom: number };

type LabelInput = {
  id: string;
  name: string;
  kind: BuildingLabelKind;
  point: Point;
};

type LotInput = { point: Point; compact: boolean };

export type PlacedLabel = {
  id: string;
  kind: BuildingLabelKind;
  /** Phía đặt tên so với mũi ghim (chỉ dùng cho tòa đang chọn) */
  side: PinSide;
  /** Độ dài mũi ghim (chỉ dùng cho tòa đang chọn) */
  tip: number;
  /** Độ lệch của nhãn so với tâm tòa nhà */
  offset: Point;
};

// Kích thước ước tính của huy hiệu nhà xe (ParkingMarker), tính từ tọa độ nhà xe
const LOT_BOX = {
  compact: { left: -22, right: 22, top: -18, bottom: 36 },
  full: { left: -46, right: 46, top: -18, bottom: 40 },
};
const PIN_HEIGHT = 28;
/** Độ dài mũi ghim: thử ngắn trước, chật quá mới kéo dài để tên nhô ra khỏi huy hiệu nhà xe */
const PIN_TIPS = [10, 28, 48, 72];
const PIN_SIDES: PinSide[] = ["up", "down", "left", "right"];
const LABEL_HEIGHT = 20;

/** Các chỗ có thể đặt nhãn, ưu tiên từ giữa tòa nhà ra ngoài */
const LABEL_OFFSETS: Point[] = [
  { x: 0, y: 0 },
  { x: 0, y: -16 },
  { x: 0, y: 16 },
  { x: -20, y: 0 },
  { x: 20, y: 0 },
];

function boxAt(point: Point, box: Box): Box {
  return {
    left: point.x + box.left,
    right: point.x + box.right,
    top: point.y + box.top,
    bottom: point.y + box.bottom,
  };
}

function overlapArea(a: Box, b: Box): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

function totalOverlap(box: Box, others: Box[]): number {
  return others.reduce((sum, other) => sum + overlapArea(box, other), 0);
}

/** Phần tên của ghim, không tính mũi ghim vì mũi mảnh và không chặn thao tác bấm */
function pinNameBox(point: Point, name: string, side: PinSide, tip: number): Box {
  const width = name.length * 9 + 20;
  const far = PIN_HEIGHT + tip;
  const boxes: Record<PinSide, Box> = {
    up: { left: -width / 2, right: width / 2, top: -far, bottom: -tip },
    down: { left: -width / 2, right: width / 2, top: tip, bottom: far },
    left: { left: -width - tip, right: -tip, top: -PIN_HEIGHT / 2, bottom: PIN_HEIGHT / 2 },
    right: { left: tip, right: width + tip, top: -PIN_HEIGHT / 2, bottom: PIN_HEIGHT / 2 },
  };
  return boxAt(point, boxes[side]);
}

function labelBox(point: Point, name: string, kind: BuildingLabelKind): Box {
  const width = name.length * 8 + (kind === "saved" ? 26 : 10);
  return boxAt(point, {
    left: -width / 2,
    right: width / 2,
    top: -LABEL_HEIGHT / 2,
    bottom: LABEL_HEIGHT / 2,
  });
}

/** Chọn phương án đè ít nhất; bằng nhau thì lấy phương án đứng trước */
function pickLeastOverlap<T>(options: T[], toBox: (option: T) => Box, taken: Box[]) {
  let best = { option: options[0], box: toBox(options[0]), overlap: Infinity };
  for (const option of options) {
    const box = toBox(option);
    const overlap = totalOverlap(box, taken);
    if (overlap < best.overlap) best = { option, box, overlap };
  }
  return best;
}

/** Xếp theo thứ tự ưu tiên: nhà xe, tòa đang chọn, tòa đánh sao, tòa khác (hết chỗ thì ẩn) */
export function placeBuildingLabels(
  buildings: LabelInput[],
  lots: LotInput[],
): PlacedLabel[] {
  const taken = lots.map((lot) =>
    boxAt(lot.point, lot.compact ? LOT_BOX.compact : LOT_BOX.full),
  );
  const placed: PlacedLabel[] = [];
  const ofKind = (kind: BuildingLabelKind) => buildings.filter((b) => b.kind === kind);

  for (const b of ofKind("selected")) {
    const best = pickLeastOverlap(
      PIN_TIPS.flatMap((tip) => PIN_SIDES.map((side) => ({ side, tip }))),
      ({ side, tip }) => pinNameBox(b.point, b.name, side, tip),
      taken,
    );
    taken.push(best.box);
    placed.push({ id: b.id, kind: b.kind, ...best.option, offset: { x: 0, y: 0 } });
  }

  for (const b of [...ofKind("saved"), ...ofKind("other")]) {
    const best = pickLeastOverlap(
      LABEL_OFFSETS,
      (o) => labelBox({ x: b.point.x + o.x, y: b.point.y + o.y }, b.name, b.kind),
      taken,
    );
    if (b.kind === "other" && best.overlap > 0) continue;
    taken.push(best.box);
    placed.push({ id: b.id, kind: b.kind, side: "up", tip: 0, offset: best.option });
  }

  return placed;
}
