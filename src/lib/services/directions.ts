// Chức năng 6 & 7 – Dịch vụ chỉ đường trên đồ thị lối đi khuôn viên HUST & tính thời gian đi bộ.

import {
  BUILDINGS,
  PARKING_LOTS,
  type LatLng,
} from "@/lib/contracts/campus";
import type {
  DirectionsResponseDto,
  DirectionsStepDto,
} from "@/types/parking";

const WALK_METERS_PER_MINUTE = 80; // ~4.8 km/h
const RIDE_METERS_PER_MINUTE = 280; // ~16.8 km/h (xe máy trong khuôn viên / đường quanh trường)
const EARTH_RADIUS_M = 6_371_000;

type GraphNode = LatLng & {
  id: string;
  label: string;
};

/** Các điểm nút giao thông & lối đi chính trong khuôn viên HUST */
const CAMPUS_JUNCTIONS: GraphNode[] = [
  { id: "gate-gp", label: "Cổng Giải Phóng (Parabol)", lat: 21.00725, lng: 105.84195 },
  { id: "gate-tdn", label: "Cổng Trần Đại Nghĩa", lat: 21.00560, lng: 105.84735 },
  { id: "gate-ltn", label: "Cổng Lê Thanh Nghị", lat: 21.00295, lng: 105.84425 },
  { id: "j-c1-west", label: "Trục đường C1 – C2", lat: 21.00675, lng: 105.84265 },
  { id: "j-c3-north", label: "Ngã ba C3 – C4", lat: 21.00640, lng: 105.84402 },
  { id: "j-c5-hub", label: "Ngã tư C5 – C10", lat: 21.00555, lng: 105.84408 },
  { id: "j-c7-east", label: "Lối đi C6 – C7 – B6", lat: 21.00588, lng: 105.84535 },
  { id: "j-tqb-center", label: "Quảng trường Tạ Quang Bửu", lat: 21.00462, lng: 105.84412 },
  { id: "j-d2-west", label: "Ngã ba D2A – D4", lat: 21.00468, lng: 105.84245 },
  { id: "j-d6-d8", label: "Lối đi bộ D6 – D8", lat: 21.00412, lng: 105.84269 },
  { id: "j-d3-d5", label: "Lối đi bộ D3 – D5", lat: 21.00455, lng: 105.84505 },
  { id: "j-d7-d9", label: "Lối đi bộ D7 – D9", lat: 21.00395, lng: 105.84452 },
  { id: "j-b1-south", label: "Ngã ba B1 – D3-5", lat: 21.00465, lng: 105.84615 },
  { id: "j-b6-b13", label: "Lối đi B6 – B13", lat: 21.00650, lng: 105.84705 },
  { id: "j-tc-north", label: "Đường ra Tòa TC", lat: 21.00340, lng: 105.84570 },
];

const ALL_NODES: GraphNode[] = [
  ...CAMPUS_JUNCTIONS,
  ...PARKING_LOTS.map((p) => ({
    id: `p:${p.id}`,
    label: p.name,
    lat: p.lat,
    lng: p.lng,
  })),
  ...BUILDINGS.map((b) => ({
    id: `b:${b.id}`,
    label: b.subtitle,
    lat: b.lat,
    lng: b.lng,
  })),
];

const EDGE_PAIRS: [string, string][] = [
  // Trục chính quanh khuôn viên
  ["gate-gp", "j-c1-west"],
  ["j-c1-west", "j-c3-north"],
  ["j-c3-north", "j-c5-hub"],
  ["j-c3-north", "j-c7-east"],
  ["j-c5-hub", "j-c7-east"],
  ["j-c5-hub", "j-tqb-center"],
  ["j-c7-east", "j-b6-b13"],
  ["j-b6-b13", "gate-tdn"],
  ["j-c7-east", "j-b1-south"],
  ["j-b1-south", "gate-tdn"],
  ["j-tqb-center", "j-d2-west"],
  ["j-d2-west", "j-d6-d8"],
  ["j-tqb-center", "j-d3-d5"],
  ["j-d3-d5", "j-b1-south"],
  ["j-tqb-center", "j-d7-d9"],
  ["j-d7-d9", "gate-ltn"],
  ["j-d7-d9", "j-tc-north"],
  ["j-b1-south", "j-tc-north"],
  ["j-d6-d8", "j-d7-d9"],
  ["j-c1-west", "j-d2-west"],
  // Nối 7 nhà xe vào các nút gần nhất
  ["p:c5", "j-c5-hub"],
  ["p:c5", "j-c7-east"],
  ["p:b1", "j-b1-south"],
  ["p:b1", "j-d3-d5"],
  ["p:b6", "j-c7-east"],
  ["p:b6", "j-b6-b13"],
  ["p:b13", "j-b6-b13"],
  ["p:b13", "gate-tdn"],
  ["p:d3-d5", "j-d3-d5"],
  ["p:d3-d5", "j-tqb-center"],
  ["p:d4-6-8", "j-d2-west"],
  ["p:d4-6-8", "j-d6-d8"],
  ["p:d7-d9", "j-d7-d9"],
  ["p:d7-d9", "j-tqb-center"],
  // Nối các tòa học vào nút gần nhất
  ["b:b1", "j-b1-south"],
  ["b:c1", "j-c1-west"],
  ["b:c2", "j-c1-west"],
  ["b:c3", "j-c3-north"],
  ["b:c3b", "j-c3-north"],
  ["b:c4", "j-c3-north"],
  ["b:c4b", "j-c3-north"],
  ["b:c5", "j-c5-hub"],
  ["b:c6", "j-c7-east"],
  ["b:c7", "j-c7-east"],
  ["b:c9", "j-c1-west"],
  ["b:c9", "j-d2-west"],
  ["b:c10", "j-c5-hub"],
  ["b:c10b", "j-c5-hub"],
  ["b:c15", "j-c7-east"],
  ["b:d2a", "j-d2-west"],
  ["b:d2b", "j-d2-west"],
  ["b:d3", "j-d3-d5"],
  ["b:d3-5", "j-d3-d5"],
  ["b:d4", "j-d2-west"],
  ["b:d4", "j-d6-d8"],
  ["b:d5", "j-d3-d5"],
  ["b:d6", "j-d6-d8"],
  ["b:d7", "j-d7-d9"],
  ["b:d8", "j-d6-d8"],
  ["b:d9", "j-d7-d9"],
  ["b:tc", "j-tc-north"],
  ["b:tqb", "j-tqb-center"],
];

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function estimateWalkMinutesFromMeters(meters: number): number {
  return Math.max(1, Math.round(meters / WALK_METERS_PER_MINUTE));
}

export function estimateRideMinutesFromMeters(meters: number): number {
  return Math.max(1, Math.round(meters / RIDE_METERS_PER_MINUTE));
}

function buildAdjacency() {
  const nodeMap = new Map(ALL_NODES.map((n) => [n.id, n]));
  const adj = new Map<string, { to: string; weight: number }[]>();

  for (const [u, v] of EDGE_PAIRS) {
    const nodeU = nodeMap.get(u);
    const nodeV = nodeMap.get(v);
    if (!nodeU || !nodeV) continue;
    const dist = haversineDistanceMeters(nodeU, nodeV);
    adj.set(u, [...(adj.get(u) ?? []), { to: v, weight: dist }]);
    adj.set(v, [...(adj.get(v) ?? []), { to: u, weight: dist }]);
  }

  return { nodeMap, adj };
}

const { nodeMap: CAMPUS_NODE_MAP, adj: CAMPUS_ADJ } = buildAdjacency();

function findNearestNode(point: LatLng): GraphNode {
  let best = CAMPUS_JUNCTIONS[0];
  let bestDist = Infinity;
  for (const node of CAMPUS_JUNCTIONS) {
    const d = haversineDistanceMeters(point, node);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

function shortestPathNodeIds(startId: string, endId: string): string[] {
  if (startId === endId) return [startId];

  const dist = new Map<string, number>([[startId, 0]]);
  const prev = new Map<string, string>();
  const unvisited = new Set<string>(CAMPUS_NODE_MAP.keys());

  while (unvisited.size > 0) {
    let current: string | null = null;
    let bestDist = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < bestDist) {
        bestDist = d;
        current = id;
      }
    }

    if (current === null || bestDist === Infinity || current === endId) {
      break;
    }
    unvisited.delete(current);

    for (const edge of CAMPUS_ADJ.get(current) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const alt = bestDist + edge.weight;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, current);
      }
    }
  }

  const path: string[] = [];
  let step: string | undefined = endId;
  while (step) {
    path.unshift(step);
    if (step === startId) break;
    step = prev.get(step);
  }
  return path[0] === startId ? path : [startId, endId];
}

function pathDistanceMeters(points: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineDistanceMeters(points[i - 1], points[i]);
  }
  return Math.max(20, Math.round(total));
}

/** Chức năng 6 & 7: Tính tuyến đường và thời gian đi xe / đi bộ trên khuôn viên HUST */
export function computeCampusDirections(params: {
  parkingId: string;
  buildingId: string | null;
  userLocation: LatLng | null;
}): DirectionsResponseDto | null {
  const parking = PARKING_LOTS.find((p) => p.id === params.parkingId);
  if (!parking) return null;

  const building = params.buildingId
    ? BUILDINGS.find((b) => b.id === params.buildingId) ?? null
    : null;

  const parkingNodeId = `p:${parking.id}`;
  const steps: DirectionsStepDto[] = [];

  // Đoạn 1: Vị trí đang đứng -> Nhà xe (đi xe)
  let ridePoints: LatLng[] = [];
  let rideMeters: number | null = null;
  let rideMinutes: number | null = null;

  if (params.userLocation) {
    const entryNode = findNearestNode(params.userLocation);
    const nodeIds = shortestPathNodeIds(entryNode.id, parkingNodeId);
    ridePoints = [
      params.userLocation,
      ...nodeIds
        .map((id) => CAMPUS_NODE_MAP.get(id))
        .filter((n): n is GraphNode => Boolean(n))
        .map((n) => ({ lat: n.lat, lng: n.lng })),
    ];
    rideMeters = pathDistanceMeters(ridePoints);
    rideMinutes = estimateRideMinutesFromMeters(rideMeters);

    steps.push({
      instruction: `Đi xe qua ${entryNode.label} tới ${parking.name}`,
      distanceMeters: rideMeters,
      durationMinutes: rideMinutes,
      mode: "ride",
    });
  }

  // Đoạn 2: Nhà xe -> Tòa học đích (đi bộ)
  let walkPoints: LatLng[] = [{ lat: parking.lat, lng: parking.lng }];
  let walkMeters = 0;
  let walkMinutes = 0;

  if (building) {
    const walkNodeIds = shortestPathNodeIds(parkingNodeId, `b:${building.id}`);
    const walkNodes = walkNodeIds
      .map((id) => CAMPUS_NODE_MAP.get(id))
      .filter((n): n is GraphNode => Boolean(n));
    walkPoints = walkNodes.map((n) => ({ lat: n.lat, lng: n.lng }));
    walkMeters = pathDistanceMeters(walkPoints);
    walkMinutes = estimateWalkMinutesFromMeters(walkMeters);

    const viaLabels = walkNodes
      .slice(1, -1)
      .map((n) => n.label)
      .slice(0, 2);
    steps.push({
      instruction:
        viaLabels.length > 0
          ? `Đi bộ qua ${viaLabels.join(" → ")} tới ${building.subtitle}`
          : `Đi bộ thẳng tới ${building.subtitle}`,
      distanceMeters: walkMeters,
      durationMinutes: walkMinutes,
      mode: "walk",
    });
  }

  const allPoints =
    ridePoints.length > 0
      ? [...ridePoints, ...walkPoints.slice(1)]
      : walkPoints;

  const totalMeters = (rideMeters ?? 0) + walkMeters;
  const totalMinutes = (rideMinutes ?? 0) + walkMinutes;

  return {
    parkingId: parking.id,
    parkingName: parking.name,
    buildingId: building?.id ?? null,
    buildingName: building?.name ?? null,
    fromLabel: params.userLocation ? "Vị trí của tôi" : parking.name,
    hasUserLocation: Boolean(params.userLocation),
    ridePoints,
    walkPoints,
    allPoints,
    rideMinutes,
    rideMeters,
    walkMinutes,
    walkMeters,
    totalMinutes,
    totalMeters,
    steps,
  };
}
