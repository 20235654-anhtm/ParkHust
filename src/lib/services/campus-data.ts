// Dữ liệu nền khuôn viên ĐH Bách khoa Hà Nội (HUST): tòa học, nhà để xe, cổng và mạng lưới lối đi.

import type { BuildingDto, Coordinates } from "@/types/parking";

export type SeedGateConfig = {
  id: string;
  name: string;
  /** Khoảng cách quẹt ngắn nhất thực tế của cổng (giây/xe) dùng để ước lượng tốc độ tối đa */
  minHeadwaySec: number;
};

export type SeedParkingConfig = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** Diện tích khu vực đỗ xe (m²) */
  areaSqm: number;
  /** Diện tích trung bình 1 xe (m²) */
  bikeAreaSqm: number;
  price: string;
  hours: string;
  vehicles: string;
  gates: SeedGateConfig[];
  /** Hệ số đông đặc trưng của nhà xe theo khung giờ (dùng cùng lịch sử quẹt thẻ các tuần trước) */
  peakBias: number;
  /** Mức độ hay xếp hàng ở cổng vào giờ cao điểm (0..1) */
  gateCongestionBias: number;
};

/** Vị trí mẫu mặc định của người dùng (gần ngã tư Trần Đại Nghĩa – Lê Thanh Nghị) khi test trên máy không có GPS tại trường */
export const DEFAULT_CAMPUS_USER_LOCATION: Coordinates & { accuracy: number } = {
  lat: 21.0033,
  lng: 105.8434,
  accuracy: 22,
};

export const HUST_BUILDINGS: BuildingDto[] = [
  {
    id: "d8",
    name: "D8",
    fullName: "Tòa D8 – Giảng đường",
    lat: 21.00375,
    lng: 105.84495,
    defaultSaved: true,
  },
  {
    id: "c7",
    name: "C7",
    fullName: "Tòa C7 – Trung tâm & Giảng đường",
    lat: 21.00525,
    lng: 105.84235,
    defaultSaved: true,
  },
  {
    id: "d9",
    name: "D9",
    fullName: "Tòa D9 – Giảng đường",
    lat: 21.00335,
    lng: 105.84435,
  },
  {
    id: "d6",
    name: "D6",
    fullName: "Tòa D6 – Giảng đường",
    lat: 21.00365,
    lng: 105.84345,
  },
  {
    id: "d3",
    name: "D3",
    fullName: "Tòa D3 – D3-5",
    lat: 21.00445,
    lng: 105.84565,
  },
  {
    id: "d5",
    name: "D5",
    fullName: "Tòa D5 – Giảng đường",
    lat: 21.00415,
    lng: 105.84635,
  },
  {
    id: "c1",
    name: "C1",
    fullName: "Tòa C1 – Hành chính & Hội trường",
    lat: 21.00585,
    lng: 105.84335,
  },
  {
    id: "c2",
    name: "C2",
    fullName: "Tòa C2 – Hội trường",
    lat: 21.00625,
    lng: 105.84365,
  },
  {
    id: "c9",
    name: "C9",
    fullName: "Tòa C9 – Giảng đường",
    lat: 21.00465,
    lng: 105.84215,
  },
  {
    id: "b1",
    name: "B1",
    fullName: "Tòa B1 – Trường CNTT & Truyền thông",
    lat: 21.00435,
    lng: 105.84695,
  },
  {
    id: "tqb",
    name: "Thư viện TQB",
    fullName: "Thư viện Tạ Quang Bửu",
    lat: 21.00475,
    lng: 105.84405,
  },
  {
    id: "tc",
    name: "TC (Nhà thi đấu)",
    fullName: "Nhà thi đấu Bách Khoa",
    lat: 21.00285,
    lng: 105.84655,
  },
];

export const HUST_PARKINGS: SeedParkingConfig[] = [
  {
    id: "c",
    name: "Nhà xe C7 (Trần Đại Nghĩa)",
    lat: 21.00535,
    lng: 105.84175,
    areaSqm: 1200, // 600 chỗ
    bikeAreaSqm: 2.0,
    price: "3.000đ / lượt (ngày) · 5.000đ (tối)",
    hours: "06:00 – 22:00",
    vehicles: "Xe máy, xe đạp, xe máy điện",
    gates: [
      { id: "c-main", name: "Cổng chính", minHeadwaySec: 5.2 },
      { id: "c-sub", name: "Cổng phụ", minHeadwaySec: 5.6 },
    ],
    peakBias: 0.78,
    gateCongestionBias: 0.35,
  },
  {
    id: "b",
    name: "Nhà xe D3 – D5",
    lat: 21.00485,
    lng: 105.84615,
    areaSqm: 800, // 400 chỗ
    bikeAreaSqm: 2.0,
    price: "3.000đ / lượt",
    hours: "06:00 – 21:30",
    vehicles: "Xe máy, xe đạp",
    gates: [
      { id: "b-main", name: "Cổng chính", minHeadwaySec: 5.4 },
      { id: "b-sub", name: "Cổng phụ", minHeadwaySec: 5.8 },
    ],
    peakBias: 0.92,
    gateCongestionBias: 0.68,
  },
  {
    id: "a",
    name: "Nhà xe Parabol (Giải Phóng)",
    lat: 21.00415,
    lng: 105.84135,
    areaSqm: 1600, // 800 chỗ
    bikeAreaSqm: 2.0,
    price: "3.000đ / lượt",
    hours: "06:00 – 21:30",
    vehicles: "Xe máy, xe đạp",
    gates: [{ id: "a-main", name: "Cổng Giải Phóng", minHeadwaySec: 5.5 }],
    peakBias: 0.72,
    gateCongestionBias: 0.94,
  },
  {
    id: "e",
    name: "Nhà xe Nhà thi đấu (Lê Thanh Nghị)",
    lat: 21.00275,
    lng: 105.84565,
    areaSqm: 1000, // 500 chỗ
    bikeAreaSqm: 2.0,
    price: "3.000đ / lượt",
    hours: "06:00 – 22:00",
    vehicles: "Xe máy, xe đạp",
    gates: [{ id: "e-main", name: "Cổng Lê Thanh Nghị", minHeadwaySec: 5.3 }],
    peakBias: 0.65,
    gateCongestionBias: 0.88,
  },
  {
    id: "d",
    name: "Nhà xe C9",
    lat: 21.00455,
    lng: 105.84265,
    areaSqm: 600, // 300 chỗ
    bikeAreaSqm: 2.0,
    price: "3.000đ / lượt",
    hours: "06:00 – 21:00",
    vehicles: "Xe máy",
    gates: [{ id: "d-main", name: "Cổng chính", minHeadwaySec: 5.6 }],
    peakBias: 1.0,
    gateCongestionBias: 0.75,
  },
];

/** Nút giao thông & lối đi bộ chính trong và quanh khuôn viên HUST */
export type CampusGraphNode = {
  id: string;
  lat: number;
  lng: number;
};

export const CAMPUS_GRAPH_NODES: CampusGraphNode[] = [
  // Trục Giải Phóng (Tây)
  { id: "gp-north", lat: 21.0058, lng: 105.8412 },
  { id: "gp-parabol", lat: 21.0042, lng: 105.8413 },
  { id: "gp-south", lat: 21.0028, lng: 105.8415 },
  // Trục nội bộ Tây (C7 - C9 - D6)
  { id: "in-c7", lat: 21.0053, lng: 105.8421 },
  { id: "in-c9", lat: 21.0046, lng: 105.8424 },
  { id: "in-d6", lat: 21.0037, lng: 105.8431 },
  // Trục trung tâm (C1 - TQB - D8 - D9)
  { id: "in-c2", lat: 21.0062, lng: 105.8435 },
  { id: "in-c1", lat: 21.0057, lng: 105.8435 },
  { id: "in-tqb-west", lat: 21.0048, lng: 105.8435 },
  { id: "in-tqb-east", lat: 21.0048, lng: 105.8446 },
  { id: "in-d8-west", lat: 21.0038, lng: 105.8443 },
  { id: "in-d8-east", lat: 21.0038, lng: 105.8452 },
  { id: "in-d9", lat: 21.0033, lng: 105.8443 },
  // Trục Đông (Trần Đại Nghĩa / D3 - D5 - B1 - TC)
  { id: "tdn-north", lat: 21.0061, lng: 105.8461 },
  { id: "in-d3", lat: 21.0048, lng: 105.8458 },
  { id: "in-d5", lat: 21.0042, lng: 105.8461 },
  { id: "in-b1", lat: 21.0043, lng: 105.8468 },
  // Trục Lê Thanh Nghị (Nam)
  { id: "ltn-west", lat: 21.0028, lng: 105.8433 },
  { id: "ltn-mid", lat: 21.0028, lng: 105.8448 },
  { id: "ltn-tc", lat: 21.0028, lng: 105.8461 },
];

export const CAMPUS_GRAPH_EDGES: [string, string][] = [
  ["gp-north", "gp-parabol"],
  ["gp-parabol", "gp-south"],
  ["gp-north", "in-c7"],
  ["gp-parabol", "in-c9"],
  ["gp-south", "ltn-west"],

  ["in-c7", "in-c9"],
  ["in-c9", "in-d6"],
  ["in-d6", "ltn-west"],

  ["in-c7", "in-c1"],
  ["in-c2", "in-c1"],
  ["in-c1", "in-tqb-west"],
  ["in-c9", "in-tqb-west"],
  ["in-tqb-west", "in-d6"],
  ["in-tqb-west", "in-tqb-east"],
  ["in-tqb-west", "in-d8-west"],
  ["in-d6", "in-d8-west"],
  ["in-d8-west", "in-d9"],
  ["in-d9", "ltn-west"],
  ["in-d9", "ltn-mid"],

  ["in-tqb-east", "in-d8-east"],
  ["in-d8-west", "in-d8-east"],
  ["in-d8-east", "ltn-mid"],

  ["in-c1", "tdn-north"],
  ["tdn-north", "in-d3"],
  ["in-tqb-east", "in-d3"],
  ["in-d3", "in-d5"],
  ["in-d8-east", "in-d5"],
  ["in-d5", "in-b1"],
  ["in-d5", "ltn-tc"],
  ["ltn-mid", "ltn-tc"],
  ["in-b1", "ltn-tc"],
];
