// Chức năng 6 & 7 – Tìm đường nội bộ khuôn viên HUST (Dijkstra) & tính thời gian đi bộ / đi xe.

import { PARKHUST_CONFIG } from "@/lib/config";
import { BUILDINGS, PARKING_LOTS } from "@/lib/contracts/campus";
import {
  CAMPUS_GRAPH_EDGES,
  CAMPUS_GRAPH_NODES,
} from "@/lib/services/campus-gates";
import type { Coordinates, RoutePlanDto, WalkEstimate } from "@/types/parking";

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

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

const NODE_BY_ID = new Map(CAMPUS_GRAPH_NODES.map((n) => [n.id, n]));

const ADJACENCY = new Map<string, { to: string; weight: number }[]>();
for (const [a, b] of CAMPUS_GRAPH_EDGES) {
  const na = NODE_BY_ID.get(a);
  const nb = NODE_BY_ID.get(b);
  if (!na || !nb) continue;
  const w = haversineMeters(na, nb);
  ADJACENCY.set(a, [...(ADJACENCY.get(a) ?? []), { to: b, weight: w }]);
  ADJACENCY.set(b, [...(ADJACENCY.get(b) ?? []), { to: a, weight: w }]);
}

function nearestNodeId(coord: Coordinates): string {
  let bestId = CAMPUS_GRAPH_NODES[0].id;
  let bestDist = Infinity;
  for (const node of CAMPUS_GRAPH_NODES) {
    const d = haversineMeters(coord, node);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

function shortestCampusPath(
  from: Coordinates,
  to: Coordinates,
): { points: Coordinates[]; meters: number } {
  const straight = haversineMeters(from, to);
  if (straight < 35) {
    return {
      points: [from, to],
      meters: Math.max(10, Math.round(straight)),
    };
  }

  const startId = nearestNodeId(from);
  const endId = nearestNodeId(to);

  if (startId === endId) {
    const mid = NODE_BY_ID.get(startId)!;
    const dist =
      haversineMeters(from, mid) + haversineMeters(mid, to);
    return {
      points: [from, { lat: mid.lat, lng: mid.lng }, to],
      meters: Math.max(15, Math.round(Math.min(dist, straight * 1.3))),
    };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set(CAMPUS_GRAPH_NODES.map((n) => n.id));

  for (const id of unvisited) {
    dist.set(id, Infinity);
    prev.set(id, null);
  }
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let smallest = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < smallest) {
        smallest = d;
        current = id;
      }
    }
    if (!current || current === endId || smallest === Infinity) break;
    unvisited.delete(current);

    for (const edge of ADJACENCY.get(current) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const candidate = smallest + edge.weight;
      if (candidate < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, candidate);
        prev.set(edge.to, current);
      }
    }
  }

  const nodeIds: string[] = [];
  let cursor: string | null = endId;
  while (cursor) {
    nodeIds.unshift(cursor);
    cursor = prev.get(cursor) ?? null;
  }

  const pathNodes = nodeIds
    .map((id) => NODE_BY_ID.get(id))
    .filter((n): n is NonNullable<typeof n> => Boolean(n))
    .map((n) => ({ lat: n.lat, lng: n.lng }));

  const points: Coordinates[] = [from, ...pathNodes, to];
  let meters = 0;
  for (let i = 1; i < points.length; i++) {
    meters += haversineMeters(points[i - 1], points[i]);
  }

  return { points, meters: Math.max(20, Math.round(meters)) };
}

export function estimateWalkBetween(
  from: Coordinates,
  to: Coordinates,
): WalkEstimate & { points: Coordinates[] } {
  const { points, meters } = shortestCampusPath(from, to);
  const minutes = Math.max(
    1,
    Math.round(meters / PARKHUST_CONFIG.movement.walkMetersPerMinute),
  );
  return { minutes, meters, points };
}

export function estimateRideMinutes(meters: number): number {
  return Math.max(
    1,
    Math.round(meters / PARKHUST_CONFIG.movement.rideMetersPerMinute),
  );
}

function subtractMinutesFromHHMM(hhmm: string, minusMinutes: number): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = (((h * 60 + m - Math.ceil(minusMinutes)) % 1440) + 1440) % 1440;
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
  const parking = PARKING_LOTS.find((p) => p.id === params.parkingId);
  if (!parking) return null;

  const building = params.buildingId
    ? BUILDINGS.find((b) => b.id === params.buildingId) ?? null
    : null;

  const parkingCoord: Coordinates = { lat: parking.lat, lng: parking.lng };

  const legToParking = params.userLocation
    ? estimateWalkBetween(params.userLocation, parkingCoord)
    : null;

  const legToBuilding = building
    ? estimateWalkBetween(parkingCoord, { lat: building.lat, lng: building.lng })
    : { minutes: 0, meters: 0, points: [] as Coordinates[] };

  const directWalkFromUser =
    params.userLocation && building
      ? (() => {
          const w = estimateWalkBetween(params.userLocation, {
            lat: building.lat,
            lng: building.lng,
          });
          return { minutes: w.minutes, meters: w.meters };
        })()
      : null;

  const rideMinutes = legToParking
    ? estimateRideMinutes(legToParking.meters)
    : null;
  const totalMeters = (legToParking?.meters ?? 0) + legToBuilding.meters;
  const totalMinutes = (rideMinutes ?? 0) + legToBuilding.minutes;

  const arriveBefore = subtractMinutesFromHHMM(
    params.classTime,
    params.gateWaitMinutes +
      legToBuilding.minutes +
      PARKHUST_CONFIG.movement.classBufferMinutes,
  );

  const toParkingPath = legToParking?.points ?? [];
  const toBuildingPath = legToBuilding.points;
  const fullPath: Coordinates[] = [
    ...toParkingPath,
    ...(toParkingPath.length > 0 && toBuildingPath.length > 0
      ? toBuildingPath.slice(1)
      : toBuildingPath),
  ];

  return {
    fromLabel: params.userLocation ? "Vị trí của tôi" : parking.name,
    parkingId: parking.id,
    parkingName: parking.name,
    buildingId: building?.id ?? null,
    buildingName: building?.name ?? null,
    rideMinutes,
    directWalkFromUser,
    walkToParking: legToParking
      ? { minutes: legToParking.minutes, meters: legToParking.meters }
      : null,
    walkToBuilding: {
      minutes: legToBuilding.minutes,
      meters: legToBuilding.meters,
    },
    totalMinutes,
    totalMeters,
    arriveBefore,
    toParkingPath,
    toBuildingPath,
    fullPath,
  };
}
