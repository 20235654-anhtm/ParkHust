// Chức năng 6 & 7 – Tìm đường ngắn nhất trên mạng đường thật quanh khuôn viên HUST và tính thời gian đi.

import {
  BUILDINGS,
  PARKING_LOTS,
  type LatLng,
} from "@/lib/contracts/campus";
import {
  BUILDING_NODES,
  PARKING_NODE,
  PATH_EDGES,
  PATH_NODES,
} from "@/lib/contracts/campus-paths";
import type {
  DirectionsResponseDto,
  DirectionsStepDto,
} from "@/types/parking";

const WALK_METERS_PER_MINUTE = 70; // ~4.2 km/h (tốc độ đi bộ thực tế trong khuôn viên trường)
const RIDE_METERS_PER_MINUTE = 280; // ~16.8 km/h (xe máy trong khuôn viên / đường quanh trường)
/** Cách đường gần nhất xa hơn mức này thì coi như ở ngoài khu vực có dữ liệu đường */
const MAX_SNAP_METERS = 120;
/** Ranh giới kinh độ giữa khuôn viên chính và dãy nhà xe phía đông Phố Trần Đại Nghĩa (B1, B6, B13) */
const TRAN_DAI_NGHIA_LNG = 105.8459;
const CROSSING_DETOUR_METERS: Record<string, number> = {
  b1: 210,  // qua đường Trần Đại Nghĩa + cổng vào trường (~3 phút)
  b6: 280,  // ra khỏi khu B6 + qua đường Trần Đại Nghĩa (~4 phút)
  b13: 210, // qua đường Trần Đại Nghĩa + đi vào khu giảng đường (~3 phút)
};

type Mode = "ride" | "walk";
type XY = { x: number; y: number };
type Edge = { a: number; b: number; ride: number; walk: boolean; meters: number };
/** Vị trí nằm trên một đoạn đường: t = 0 ở đầu a, t = 1 ở đầu b */
type Snap = { edge: Edge; t: number; point: LatLng; meters: number };
type Route = { points: LatLng[]; meters: number };

// Khu vực chỉ rộng ~1 km nên tính khoảng cách trên mặt phẳng (mét) là đủ chính xác.
const ORIGIN: LatLng = { lat: 21.005, lng: 105.844 };
const METERS_PER_LAT = 110_574;
const METERS_PER_LNG = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

function toXY(p: LatLng): XY {
  return {
    x: (p.lng - ORIGIN.lng) * METERS_PER_LNG,
    y: (p.lat - ORIGIN.lat) * METERS_PER_LAT,
  };
}

const NODES: LatLng[] = [];
for (let i = 0; i < PATH_NODES.length; i += 2) {
  NODES.push({
    lat: 21 + PATH_NODES[i] / 1e6,
    lng: 105.8 + PATH_NODES[i + 1] / 1e6,
  });
}
const NODES_XY = NODES.map(toXY);

const EDGES: Edge[] = [];
const RIDE_EDGES: Edge[] = [];
const EDGES_AT: Edge[][] = NODES.map(() => []);
for (let i = 0; i < PATH_EDGES.length; i += 3) {
  const [a, b, code] = [PATH_EDGES[i], PATH_EDGES[i + 1], PATH_EDGES[i + 2]];
  const edge: Edge = {
    a,
    b,
    ride: code % 3,
    walk: code >= 3,
    meters: Math.hypot(
      NODES_XY[a].x - NODES_XY[b].x,
      NODES_XY[a].y - NODES_XY[b].y,
    ),
  };
  EDGES.push(edge);
  if (edge.ride > 0) RIDE_EDGES.push(edge);
  EDGES_AT[a].push(edge);
  EDGES_AT[b].push(edge);
}

function canTravel(edge: Edge, mode: Mode, forward: boolean): boolean {
  if (mode === "walk") return edge.walk;
  return edge.ride === 1 || (edge.ride === 2 && forward);
}

function isSamePoint(a: LatLng, b: LatLng): boolean {
  return Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lng - b.lng) < 1e-6;
}

/** Điểm gần nhất nằm trên tập đoạn đường đầu vào */
function snapToPath(p: LatLng, candidateEdges: readonly Edge[]): Snap | null {
  const { x, y } = toXY(p);
  let best: Snap | null = null;
  for (const edge of candidateEdges) {
    const a = NODES_XY[edge.a];
    const b = NODES_XY[edge.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t =
      lengthSq === 0
        ? 0
        : Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / lengthSq));
    const meters = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
    if (meters <= MAX_SNAP_METERS && (!best || meters < best.meters)) {
      const from = NODES[edge.a];
      const to = NODES[edge.b];
      best = {
        edge,
        t,
        meters,
        point: {
          lat: from.lat + t * (to.lat - from.lat),
          lng: from.lng + t * (to.lng - from.lng),
        },
      };
    }
  }
  return best;
}

function pushMinHeap(
  nodes: number[],
  scores: number[],
  node: number,
  score: number,
): void {
  let idx = nodes.length;
  nodes.push(node);
  scores.push(score);
  while (idx > 0) {
    const parent = (idx - 1) >> 1;
    if (scores[parent] <= score) break;
    nodes[idx] = nodes[parent];
    scores[idx] = scores[parent];
    idx = parent;
  }
  nodes[idx] = node;
  scores[idx] = score;
}

function popMinHeap(
  nodes: number[],
  scores: number[],
): { node: number; score: number } {
  const node = nodes[0];
  const score = scores[0];
  const lastNode = nodes.pop()!;
  const lastScore = scores.pop()!;
  const len = nodes.length;
  if (len > 0) {
    let idx = 0;
    while (true) {
      const left = idx * 2 + 1;
      if (left >= len) break;
      const right = left + 1;
      const smallest =
        right < len && scores[right] < scores[left] ? right : left;
      if (lastScore <= scores[smallest]) break;
      nodes[idx] = nodes[smallest];
      scores[idx] = scores[smallest];
      idx = smallest;
    }
    nodes[idx] = lastNode;
    scores[idx] = lastScore;
  }
  return { node, score };
}

/**
 * A* / Dijkstra dùng Binary Min-Heap O((V + E) log V) và typed array:
 * - Một đích: dùng heuristic Euclid (nhất quán & tối ưu) để thu hẹp không gian tìm kiếm.
 * - Nhiều đích: chạy Dijkstra đa đích, dừng ngay tại cửa gần nhất.
 */
function findRoute(
  starts: { node: number; meters: number }[],
  targets: readonly number[],
  mode: Mode,
): Route | null {
  if (starts.length === 0 || targets.length === 0) return null;

  const nodeCount = NODES.length;
  const dist = new Float64Array(nodeCount);
  dist.fill(Infinity);
  const prev = new Int32Array(nodeCount);
  prev.fill(-1);

  const heapNodes: number[] = [];
  const heapScores: number[] = [];
  const targetSet = new Set(targets);
  const singleTarget = targets.length === 1 ? targets[0] : -1;
  const targetXY = singleTarget >= 0 ? NODES_XY[singleTarget] : null;
  const heuristic = (node: number): number =>
    targetXY
      ? Math.hypot(
          NODES_XY[node].x - targetXY.x,
          NODES_XY[node].y - targetXY.y,
        )
      : 0;

  for (const { node, meters } of starts) {
    if (meters >= dist[node]) continue;
    dist[node] = meters;
    pushMinHeap(heapNodes, heapScores, node, meters + heuristic(node));
  }

  while (heapNodes.length > 0) {
    const { node: current, score } = popMinHeap(heapNodes, heapScores);
    const currentMeters = dist[current];
    if (score > currentMeters + heuristic(current) + 1e-9) continue;

    if (targetSet.has(current)) {
      const points: LatLng[] = [];
      for (let node = current; node !== -1; node = prev[node]) {
        points.unshift(NODES[node]);
      }
      return { points, meters: Math.round(currentMeters) };
    }

    for (const edge of EDGES_AT[current]) {
      const forward = edge.a === current;
      if (!canTravel(edge, mode, forward)) continue;
      const next = forward ? edge.b : edge.a;
      const meters = currentMeters + edge.meters;
      if (meters >= dist[next]) continue;
      dist[next] = meters;
      prev[next] = current;
      pushMinHeap(heapNodes, heapScores, next, meters + heuristic(next));
    }
  }
  return null;
}

const rideRouteCache = new Map<string, Route | null>();
const MAX_RIDE_CACHE_SIZE = 64;

/** Đường đi xe máy từ vị trí người dùng tới nhà xe; null khi ở ngoài khu vực có dữ liệu đường */
function findRideRoute(from: LatLng, parkingId: string): Route | null {
  const cacheKey = `${parkingId}:${Math.round(from.lat * 1e6)},${Math.round(from.lng * 1e6)}`;
  const cached = rideRouteCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const parkingNode = PARKING_NODE[parkingId];
  const snap = snapToPath(from, RIDE_EDGES);
  let result: Route | null = null;

  if (parkingNode !== undefined && snap) {
    const { edge, t, point } = snap;
    const starts = [];
    if (canTravel(edge, "ride", false)) {
      starts.push({ node: edge.a, meters: t * edge.meters });
    }
    if (canTravel(edge, "ride", true)) {
      starts.push({ node: edge.b, meters: (1 - t) * edge.meters });
    }
    const route = findRoute(starts, [parkingNode], "ride");
    if (route) {
      const points =
        route.points.length > 0 && isSamePoint(point, route.points[0])
          ? route.points
          : [point, ...route.points];
      result = { ...route, points };
    }
  }

  if (rideRouteCache.size >= MAX_RIDE_CACHE_SIZE) {
    const oldestKey = rideRouteCache.keys().next().value;
    if (oldestKey !== undefined) rideRouteCache.delete(oldestKey);
  }
  rideRouteCache.set(cacheKey, result);
  return result;
}

const walkRouteCache = new Map<string, Route | null>();

/** Đường đi bộ ngắn nhất từ nhà xe tới cửa gần nhất của tòa; null khi chưa có dữ liệu cho cặp này */
export function findWalkRoute(parkingId: string, buildingId: string): Route | null {
  const key = `${parkingId}>${buildingId}`;
  const cached = walkRouteCache.get(key);
  if (cached !== undefined) return cached;

  const parkingNode = PARKING_NODE[parkingId];
  const doors = BUILDING_NODES[buildingId];
  const route =
    parkingNode === undefined || !doors
      ? null
      : findRoute([{ node: parkingNode, meters: 0 }], doors, "walk");
  walkRouteCache.set(key, route);
  return route;
}

export function estimateWalkMinutesFromMeters(meters: number): number {
  return Math.max(1, Math.round(meters / WALK_METERS_PER_MINUTE));
}

/** Cộng thêm quãng đường sang đường Trần Đại Nghĩa cho các bãi B1, B6, B13 khi đi tới tòa trong khuôn viên chính */
export function estimateCampusWalk(
  parkingId: string,
  buildingId: string,
  rawMeters: number,
): { minutes: number; meters: number } {
  const building = BUILDINGS.find((b) => b.id === buildingId);
  const extra =
    building && building.lng < TRAN_DAI_NGHIA_LNG
      ? (CROSSING_DETOUR_METERS[parkingId] ?? 0)
      : 0;
  const meters = rawMeters + extra;
  return {
    minutes: estimateWalkMinutesFromMeters(meters),
    meters,
  };
}

function estimateRideMinutesFromMeters(meters: number): number {
  return Math.max(1, Math.round(meters / RIDE_METERS_PER_MINUTE));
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

  const steps: DirectionsStepDto[] = [];

  // Đoạn 1: Vị trí đang đứng -> Nhà xe (đi xe)
  const ride =
    params.userLocation && findRideRoute(params.userLocation, parking.id);
  const rideMinutes = ride && estimateRideMinutesFromMeters(ride.meters);
  if (ride && rideMinutes !== null) {
    steps.push({
      instruction: `Đi xe máy tới ${parking.name}`,
      distanceMeters: ride.meters,
      durationMinutes: rideMinutes,
      mode: "ride",
    });
  }

  // Đoạn 2: Nhà xe -> Tòa học đích (đi bộ)
  const walk = building && findWalkRoute(parking.id, building.id);
  const adjustedWalk =
    walk && building
      ? estimateCampusWalk(parking.id, building.id, walk.meters)
      : null;
  const walkMeters = adjustedWalk?.meters ?? 0;
  const walkMinutes = adjustedWalk?.minutes ?? 0;
  if (walk && building) {
    steps.push({
      instruction: `Đi bộ tới ${building.subtitle}`,
      distanceMeters: walkMeters,
      durationMinutes: walkMinutes,
      mode: "walk",
    });
  }

  const ridePoints = ride?.points ?? [];
  const walkPoints = walk?.points ?? [];
  const allPoints =
    ridePoints.length > 0 &&
    walkPoints.length > 0 &&
    isSamePoint(ridePoints[ridePoints.length - 1], walkPoints[0])
      ? [...ridePoints, ...walkPoints.slice(1)]
      : [...ridePoints, ...walkPoints];

  return {
    parkingId: parking.id,
    parkingName: parking.name,
    buildingId: building?.id ?? null,
    buildingName: building?.name ?? null,
    fromLabel: ride ? "Vị trí của tôi" : parking.name,
    hasUserLocation: Boolean(params.userLocation),
    outsideCampusArea: Boolean(params.userLocation) && !ride,
    ridePoints,
    walkPoints,
    allPoints,
    rideMinutes,
    rideMeters: ride?.meters ?? null,
    walkMinutes,
    walkMeters,
    totalMinutes: (rideMinutes ?? 0) + walkMinutes,
    totalMeters: (ride?.meters ?? 0) + walkMeters,
    steps,
  };
}
