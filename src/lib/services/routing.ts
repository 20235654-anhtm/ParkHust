// Chức năng 6 & 7 – Chỉ đường trên bản đồ & Tính thời gian đi bộ từ vị trí hiện tại đến đích.

import { PARKHUST_CONFIG } from "@/lib/config";
import {
  CAMPUS_GRAPH_EDGES,
  CAMPUS_GRAPH_NODES,
  HUST_BUILDINGS,
  HUST_PARKINGS,
} from "@/lib/services/campus-data";
import type { Coordinates, RoutePlanDto, WalkEstimate } from "@/types/parking";

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Khoảng cách đường chim bay Haversine (mét) */
export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function nearestNodeId(point: Coordinates): string {
  let bestId = CAMPUS_GRAPH_NODES[0].id;
  let bestDist = Infinity;
  for (const node of CAMPUS_GRAPH_NODES) {
    const d = haversineMeters(point, node);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

/** Tìm đường đi thực tế theo mạng lưới đường nội bộ khuôn viên HUST (Dijkstra) */
export function findCampusPath(from: Coordinates, to: Coordinates): {
  path: Coordinates[];
  meters: number;
} {
  const direct = haversineMeters(from, to);
  if (direct < 85) {
    const meters = Math.max(20, Math.round(direct * 1.15));
    return { path: [from, to], meters };
  }

  // Nếu người dùng đứng quá xa khuôn viên (> 1.8 km), nối tới nút cổng gần nhất rồi đi trong trường
  const nodeMap = new Map(CAMPUS_GRAPH_NODES.map((n) => [n.id, n]));
  const adj = new Map<string, { to: string; weight: number }[]>();

  for (const node of CAMPUS_GRAPH_NODES) {
    adj.set(node.id, []);
  }
  for (const [u, v] of CAMPUS_GRAPH_EDGES) {
    const nu = nodeMap.get(u);
    const nv = nodeMap.get(v);
    if (!nu || !nv) continue;
    const w = haversineMeters(nu, nv);
    adj.get(u)!.push({ to: v, weight: w });
    adj.get(v)!.push({ to: u, weight: w });
  }

  const startId = nearestNodeId(from);
  const endId = nearestNodeId(to);

  if (startId === endId) {
    const mid = nodeMap.get(startId)!;
    const meters = Math.round(haversineMeters(from, mid) + haversineMeters(mid, to));
    return {
      path: [from, { lat: mid.lat, lng: mid.lng }, to],
      meters: Math.max(30, meters),
    };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const visited = new Set<string>();

  for (const node of CAMPUS_GRAPH_NODES) {
    dist.set(node.id, Infinity);
    prev.set(node.id, null);
  }
  dist.set(startId, 0);

  while (visited.size < CAMPUS_GRAPH_NODES.length) {
    let u: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || u === endId) break;
    visited.add(u);

    for (const edge of adj.get(u) ?? []) {
      if (visited.has(edge.to)) continue;
      const cand = best + edge.weight;
      if (cand < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, cand);
        prev.set(edge.to, u);
      }
    }
  }

  const graphCoords: Coordinates[] = [];
  let cur: string | null = endId;
  while (cur) {
    const n = nodeMap.get(cur);
    if (n) graphCoords.unshift({ lat: n.lat, lng: n.lng });
    cur = prev.get(cur) ?? null;
  }

  const path = [from, ...graphCoords, to];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += haversineMeters(path[i - 1], path[i]);
  }
  const meters = Math.max(30, Math.round(total));
  return { path, meters };
}

export function metersToWalkEstimate(meters: number): WalkEstimate {
  const roundedMeters = Math.max(20, Math.round(meters / 5) * 5);
  const minutes = Math.max(
    1,
    Math.round(roundedMeters / PARKHUST_CONFIG.movement.walkMetersPerMinute),
  );
  return { minutes, meters: roundedMeters };
}

export function estimateWalkBetween(from: Coordinates, to: Coordinates): WalkEstimate & {
  path: Coordinates[];
} {
  const { path, meters } = findCampusPath(from, to);
  const estimate = metersToWalkEstimate(meters);
  return { ...estimate, path };
}

export function subtractMinutesFromHHMM(hhmm: string, minusMinutes: number): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = ((h * 60 + m - Math.round(minusMinutes)) % 1440 + 1440) % 1440;
  const outH = String(Math.floor(total / 60)).padStart(2, "0");
  const outM = String(total % 60).padStart(2, "0");
  return `${outH}:${outM}`;
}

export function buildRoutePlan(params: {
  userLocation: Coordinates | null;
  parkingId: string;
  buildingId: string | null;
  classTime: string;
  gateWaitMinutes: number;
}): RoutePlanDto | null {
  const parking = HUST_PARKINGS.find((p) => p.id === params.parkingId);
  if (!parking) return null;

  const building = params.buildingId
    ? HUST_BUILDINGS.find((b) => b.id === params.buildingId) ?? null
    : null;

  const parkingCoord: Coordinates = { lat: parking.lat, lng: parking.lng };

  const walkToBuildingData = building
    ? estimateWalkBetween(parkingCoord, { lat: building.lat, lng: building.lng })
    : { minutes: 0, meters: 0, path: [parkingCoord] };

  let toParkingPath: Coordinates[] = [];
  let walkToParking: WalkEstimate | null = null;
  let rideMinutes: number | null = null;
  let directWalkFromUser: WalkEstimate | null = null;

  if (params.userLocation) {
    const toPark = estimateWalkBetween(params.userLocation, parkingCoord);
    toParkingPath = toPark.path;
    walkToParking = { minutes: toPark.minutes, meters: toPark.meters };
    rideMinutes = Math.max(
      1,
      Math.round(toPark.meters / PARKHUST_CONFIG.movement.rideMetersPerMinute),
    );

    const targetCoord = building
      ? { lat: building.lat, lng: building.lng }
      : parkingCoord;
    const direct = estimateWalkBetween(params.userLocation, targetCoord);
    directWalkFromUser = { minutes: direct.minutes, meters: direct.meters };
  }

  const totalMeters = (walkToParking?.meters ?? 0) + walkToBuildingData.meters;
  const totalMinutes = (rideMinutes ?? 0) + walkToBuildingData.minutes;
  const arriveBefore = subtractMinutesFromHHMM(
    params.classTime,
    params.gateWaitMinutes +
      walkToBuildingData.minutes +
      PARKHUST_CONFIG.movement.classBufferMinutes,
  );

  const toBuildingPath = building ? walkToBuildingData.path : [];
  const fullPath =
    toParkingPath.length > 0
      ? [...toParkingPath, ...toBuildingPath.slice(1)]
      : toBuildingPath.length > 0
        ? toBuildingPath
        : [parkingCoord];

  return {
    fromLabel: params.userLocation ? "Vị trí của tôi" : parking.name,
    parkingId: parking.id,
    parkingName: parking.name,
    buildingId: building?.id ?? null,
    buildingName: building?.name ?? null,
    rideMinutes,
    directWalkFromUser,
    walkToParking,
    walkToBuilding: {
      minutes: walkToBuildingData.minutes,
      meters: walkToBuildingData.meters,
    },
    totalMinutes: Math.max(1, totalMinutes),
    totalMeters: Math.max(20, totalMeters),
    arriveBefore,
    toParkingPath,
    toBuildingPath,
    fullPath,
  };
}
