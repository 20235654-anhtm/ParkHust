"use client";

// Màn chính (2.1): bản đồ thật (OpenStreetMap) làm nền + các lớp nổi.
// Đây là nơi DUY NHẤT gọi API (/api/parkings, /api/buildings, /api/recommendations,
// /api/directions, /api/parkings/[id]/forecast, /api/reports) và giữ state màn hình.
// Bố cục: điện thoại phủ lên bản đồ; từ lg (≥1024px) panel trái cố định rộng w-96.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { BuildingPicker } from "@/components/building/building-picker";
import { TopBar } from "@/components/building/top-bar";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingSkeleton } from "@/components/common/loading-skeleton";
import { DirectionsBar } from "@/components/directions/directions-bar";
import { DirectionsSteps } from "@/components/directions/directions-steps";
import { LastUpdated } from "@/components/map/last-updated";
import { LocateButton } from "@/components/map/locate-button";
import { MapLegend } from "@/components/map/map-legend";
import { MapView } from "@/components/map/map-view";
import { ParkingDetailSheet } from "@/components/parking/parking-detail-sheet";
import { ParkingPreview } from "@/components/parking/parking-preview";
import { ClassTimeChips } from "@/components/recommendation/class-time-chips";
import {
  RecommendationSheet,
  type SheetSnap,
} from "@/components/recommendation/recommendation-sheet";
import { ReportPrompt } from "@/components/report/report-prompt";
import { PARKHUST_CONFIG } from "@/lib/config";
import type { LatLng } from "@/lib/contracts/campus";
import {
  classTimes as defaultClassTimes,
  crowdForecast as fallbackCrowdForecast,
  directionsSummary,
  lastUpdated as initialLastUpdated,
  offlineDataTime,
  parkingLots as initialParkingLots,
  predictionLabel,
  userLocation as defaultUserLocation,
} from "@/lib/mock-data";
import {
  HUST_BUILDINGS,
  estimateWalkToBuilding,
  getRecommendationsForBuilding,
  getUpcomingClassTimes,
} from "@/lib/services/recommendation";
import type { ParkingSummaryDto, RoutePlanDto } from "@/types/parking";
import type {
  BuildingDto,
  RecommendationItemDto,
  RecommendationsResponseDto,
} from "@/types/recommendation";

type DemoState = "normal" | "loading" | "offline" | "no-location";

// TODO: đổi giá trị này để xem nhanh các màn đặc biệt (2.8).
const DEMO_STATE = "normal" as DemoState;

const STORAGE_KEYS = {
  savedBuildings: "parkhust:savedBuildings",
  selectedBuilding: "parkhust:selectedBuilding",
  lastParkingSession: "parkhust:lastParkingSession",
} as const;

type StoredParkingSession = {
  sessionId: string;
  parkingId: string;
  parkingName: string;
  chosenAt: number;
  handled: boolean;
};

type ForecastView = {
  dayLabel: string;
  isPrediction: boolean;
  currentHour: number;
  hours: { hour: number; level: number }[];
};

const VN_DAYS = [
  "",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
  "Chủ Nhật",
];

const NEXT_SNAP: Record<SheetSnap, SheetSnap> = {
  collapsed: "half",
  half: "full",
  full: "collapsed",
};

const INITIAL_PARKINGS: ParkingSummaryDto[] = initialParkingLots.map((p) => ({
  ...p,
  gates: p.gates.map((g, idx) => ({
    id: `${p.id}-${idx === 0 ? "main" : "sub"}`,
    name: g.name,
    status: g.status,
    label: g.label,
    perMinute: g.perMinute,
    avgHeadwaySec: null,
    updatedAt: initialLastUpdated,
  })),
  updatedAt: initialLastUpdated,
  updatedLabel: p.isPrediction ? predictionLabel : `Cập nhật ${initialLastUpdated}`,
  walkFromUser: null,
}));

function buildForecastView(api: {
  dayOfWeek?: number;
  slots?: { timeSlot: string; level: number; isPrediction: boolean }[];
}): ForecastView | null {
  if (!api.slots || api.slots.length === 0) return null;

  const byHour = new Map<number, number[]>();
  for (const slot of api.slots) {
    const hour = Number(slot.timeSlot.slice(0, 2));
    if (!Number.isFinite(hour)) continue;
    const list = byHour.get(hour) ?? [];
    list.push(slot.level);
    byHour.set(hour, list);
  }

  const hours = Array.from(byHour.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([hour, vals]) => ({
      hour,
      level: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length),
    }));

  if (hours.length === 0) return null;

  const currentHour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );

  return {
    dayLabel: VN_DAYS[api.dayOfWeek ?? 1] ?? "Hôm nay",
    isPrediction: api.slots.some((s) => s.isPrediction),
    currentHour,
    hours,
  };
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function Home() {
  const [buildingsList, setBuildingsList] = useState<BuildingDto[]>(HUST_BUILDINGS);
  const [parkings, setParkings] = useState<ParkingSummaryDto[]>(INITIAL_PARKINGS);
  const [lastUpdated, setLastUpdated] = useState(initialLastUpdated);
  const [lastSuccessTime, setLastSuccessTime] = useState(offlineDataTime);
  const [dataError, setDataError] = useState(false);

  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>("d8");
  const [savedBuildingIds, setSavedBuildingIds] = useState<string[]>(() =>
    HUST_BUILDINGS.filter((b) => b.saved).map((b) => b.id),
  );
  const [availableClassTimes, setAvailableClassTimes] =
    useState<string[]>(defaultClassTimes);
  const [classTime, setClassTime] = useState(defaultClassTimes[0]);

  const [fetchedRecommendation, setFetchedRecommendation] =
    useState<RecommendationsResponseDto | null>(null);
  const [detailForecast, setDetailForecast] = useState<ForecastView | null>(null);
  const [routePlan, setRoutePlan] = useState<RoutePlanDto | null>(null);

  const [buildingPickerOpen, setBuildingPickerOpen] = useState(false);
  const [previewParkingId, setPreviewParkingId] = useState<string | null>(null);
  const [detailParkingId, setDetailParkingId] = useState<string | null>(null);
  const [directionsParkingId, setDirectionsParkingId] = useState<string | null>(null);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("collapsed");

  const [userLocation, setUserLocation] = useState<
    (LatLng & { accuracy: number }) | null
  >(() => (DEMO_STATE === "no-location" ? null : defaultUserLocation));
  const [locationErrorVisible, setLocationErrorVisible] = useState(
    DEMO_STATE === "no-location",
  );
  const [isTrackingGps, setIsTrackingGps] = useState(false);
  const watchIdRef = useRef<number | null>(null);

  const [reportTarget, setReportTarget] = useState<{
    sessionId: string;
    parkingId: string;
    parkingName: string;
  } | null>(null);

  const focusNonceRef = useRef(0);
  const prevOccupiedRef = useRef<Map<string, number> | null>(null);
  const [focusPoint, setFocusPoint] = useState<
    (LatLng & { nonce: number; zoom?: number }) | null
  >(null);

  const flyTo = useCallback((coord: LatLng, zoom = 17) => {
    focusNonceRef.current += 1;
    setFocusPoint({ ...coord, zoom, nonce: focusNonceRef.current });
  }, []);

  const checkPendingReportPrompt = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.lastParkingSession);
      if (!raw) return;
      const session = JSON.parse(raw) as StoredParkingSession;
      if (!session || session.handled || !session.parkingId) return;

      const elapsedMin = (Date.now() - session.chosenAt) / 60_000;
      if (elapsedMin > PARKHUST_CONFIG.report.promptMaxMinutes) {
        window.localStorage.setItem(
          STORAGE_KEYS.lastParkingSession,
          JSON.stringify({ ...session, handled: true }),
        );
        return;
      }

      // Chuẩn 5–20 phút; cho phép hiện sau >= 1 giây khi mở lại / tải lại trang để dễ test
      if (elapsedMin >= 1 / 60) {
        setReportTarget({
          sessionId: session.sessionId,
          parkingId: session.parkingId,
          parkingName: session.parkingName,
        });
      }
    } catch {
      // Bỏ qua lỗi localStorage
    }
  }, []);

  // Khôi phục tòa học từ localStorage, chọn sẵn giờ vào lớp gần nhất và kiểm tra báo cáo chờ
  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      const upcoming = getUpcomingClassTimes(new Date());
      setAvailableClassTimes(upcoming.chips);
      setClassTime(upcoming.nearest);

      try {
        const rawSaved = window.localStorage.getItem(STORAGE_KEYS.savedBuildings);
        if (rawSaved) {
          const parsed = JSON.parse(rawSaved) as unknown;
          if (
            Array.isArray(parsed) &&
            parsed.every((item) => typeof item === "string")
          ) {
            setSavedBuildingIds(parsed);
          }
        }
        const rawSelected = window.localStorage.getItem(
          STORAGE_KEYS.selectedBuilding,
        );
        if (rawSelected !== null) {
          setSelectedBuildingId(rawSelected || null);
        }
      } catch {
        // Giữ mặc định nếu trình duyệt chặn localStorage
      }
      checkPendingReportPrompt();
    }, 0);

    const onVisibility = () => {
      if (document.visibilityState === "visible") checkPendingReportPrompt();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearTimeout(initTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      if (
        watchIdRef.current !== null &&
        typeof navigator !== "undefined" &&
        "geolocation" in navigator
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [checkPendingReportPrompt]);

  // Tải danh sách 26 tòa học từ GET /api/buildings
  useEffect(() => {
    let cancelled = false;
    async function loadBuildings() {
      try {
        const res = await fetch("/api/buildings");
        if (!res.ok) return;
        const data = (await res.json()) as { buildings?: BuildingDto[] };
        if (!cancelled && Array.isArray(data.buildings) && data.buildings.length > 0) {
          setBuildingsList(data.buildings);
        }
      } catch {
        // Giữ HUST_BUILDINGS dự phòng
      }
    }
    void loadBuildings();
    return () => {
      cancelled = true;
    };
  }, []);

  // Tải tình trạng 7 nhà xe & đề xuất định kỳ mỗi 2 giây (khớp nhịp quẹt thẻ Arduino)
  const fetchLiveData = useCallback(async () => {
    try {
      const pParams = new URLSearchParams();
      if (selectedBuildingId) pParams.set("building", selectedBuildingId);
      if (userLocation) {
        pParams.set("lat", String(userLocation.lat));
        pParams.set("lng", String(userLocation.lng));
      }

      const parkingsReq = fetch(`/api/parkings?${pParams.toString()}`);
      const recReq = selectedBuildingId
        ? fetch(
            `/api/recommendations?${new URLSearchParams({
              building: selectedBuildingId,
              time: classTime,
            }).toString()}`,
          )
        : Promise.resolve(null);

      const [parkingsRes, recRes] = await Promise.all([parkingsReq, recReq]);
      if (!parkingsRes.ok) throw new Error("Lỗi tải danh sách nhà xe");

      const pJson = (await parkingsRes.json()) as {
        parkings: ParkingSummaryDto[];
        lastUpdated: string;
      };
      const nextOccupied = new Map<string, number>();
      for (const p of pJson.parkings) {
        const occupied = Math.max(0, p.total - p.free);
        nextOccupied.set(p.id, occupied);
        const prev = prevOccupiedRef.current?.get(p.id);
        if (prev !== undefined && occupied !== prev) {
          const delta = occupied - prev;
          if (delta > 0) {
            toast.success(`${p.name}: +${delta} xe vào`, {
              description: `Đang gửi: ${occupied} xe · Còn ${p.free}/${p.total} chỗ`,
            });
          } else {
            toast.info(`${p.name}: ${delta} xe ra`, {
              description: `Đang gửi: ${occupied} xe · Còn ${p.free}/${p.total} chỗ`,
            });
          }
        }
      }
      prevOccupiedRef.current = nextOccupied;
      setParkings(pJson.parkings);
      setLastUpdated(pJson.lastUpdated);
      setLastSuccessTime(pJson.lastUpdated);

      if (recRes && recRes.ok) {
        const recJson = (await recRes.json()) as RecommendationsResponseDto;
        setFetchedRecommendation(recJson);
      } else if (!selectedBuildingId) {
        setFetchedRecommendation(null);
      }
      setDataError(false);
    } catch {
      setDataError(true);
    }
  }, [classTime, selectedBuildingId, userLocation]);

  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      void fetchLiveData();
    }, 0);
    const interval = window.setInterval(() => {
      void fetchLiveData();
    }, 2_000);
    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(interval);
    };
  }, [fetchLiveData]);

  // Chức năng 5: tải dự đoán theo thứ & khung giờ từ API feat/du-doan khi mở chi tiết
  useEffect(() => {
    if (!detailParkingId) return;
    let cancelled = false;
    async function loadForecast() {
      try {
        const res = await fetch(`/api/parkings/${detailParkingId}/forecast`);
        if (!res.ok) {
          if (!cancelled) setDetailForecast(null);
          return;
        }
        const json = (await res.json()) as {
          dayOfWeek?: number;
          slots?: { timeSlot: string; level: number; isPrediction: boolean }[];
        };
        if (!cancelled) setDetailForecast(buildForecastView(json));
      } catch {
        if (!cancelled) setDetailForecast(null);
      }
    }
    void loadForecast();
    return () => {
      cancelled = true;
    };
  }, [detailParkingId]);

  // Chức năng 6: gọi API GET /api/directions để lấy đường đi Dijkstra thật
  useEffect(() => {
    if (!directionsParkingId) return;
    let cancelled = false;
    async function loadRoute() {
      try {
        const qs = new URLSearchParams({
          parking: directionsParkingId!,
          time: classTime,
        });
        if (selectedBuildingId) qs.set("building", selectedBuildingId);
        if (userLocation) {
          qs.set("lat", String(userLocation.lat));
          qs.set("lng", String(userLocation.lng));
        }
        const res = await fetch(`/api/directions?${qs.toString()}`);
        if (!res.ok) return;
        const json = (await res.json()) as { route: RoutePlanDto };
        if (!cancelled) setRoutePlan(json.route);
      } catch {
        // Fallback sang đường nối thẳng khi mất kết nối
      }
    }
    void loadRoute();
    return () => {
      cancelled = true;
    };
  }, [classTime, directionsParkingId, selectedBuildingId, userLocation]);

  const selectedBuilding =
    buildingsList.find((b) => b.id === selectedBuildingId) ?? null;

  const findParking = useCallback(
    (id: string | null) => parkings.find((p) => p.id === id),
    [parkings],
  );

  const activeRecommendation = useMemo(() => {
    if (!selectedBuildingId) return null;
    if (
      fetchedRecommendation &&
      fetchedRecommendation.buildingId === selectedBuildingId &&
      fetchedRecommendation.classTime === classTime
    ) {
      return fetchedRecommendation;
    }
    return getRecommendationsForBuilding({
      buildingId: selectedBuildingId,
      classTime,
      parkings,
    });
  }, [classTime, fetchedRecommendation, parkings, selectedBuildingId]);

  const recommendationItems: RecommendationItemDto[] =
    activeRecommendation?.items ?? [];
  const hiddenFullNames: string[] = activeRecommendation?.hiddenFullNames ?? [];

  function withWalkToSelectedBuilding(parking: ParkingSummaryDto | undefined) {
    if (!parking) return undefined;
    if (!selectedBuilding) return parking;
    return {
      ...parking,
      walk: estimateWalkToBuilding(parking, selectedBuilding),
    };
  }

  const previewParking = withWalkToSelectedBuilding(findParking(previewParkingId));
  const detailParking = withWalkToSelectedBuilding(findParking(detailParkingId));
  const directionsParking = withWalkToSelectedBuilding(
    findParking(directionsParkingId),
  );

  const activeRoutePoints =
    directionsParking && routePlan?.parkingId === directionsParking.id
      ? routePlan.fullPath
      : directionsParking
        ? [
            ...(userLocation ? [userLocation] : []),
            directionsParking,
            ...(selectedBuilding ? [selectedBuilding] : []),
          ]
        : null;

  function openDetail(id: string) {
    const target = findParking(id);
    if (target) flyTo({ lat: target.lat, lng: target.lng }, 17);
    setPreviewParkingId(null);
    setDetailForecast(null);
    setDetailParkingId(id);
  }

  function startDirections(id: string) {
    const target = findParking(id);
    if (target) {
      try {
        const session: StoredParkingSession = {
          sessionId: makeUuid(),
          parkingId: target.id,
          parkingName: target.name,
          chosenAt: Date.now(),
          handled: false,
        };
        window.localStorage.setItem(
          STORAGE_KEYS.lastParkingSession,
          JSON.stringify(session),
        );
      } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
      }
    }
    setPreviewParkingId(null);
    setDetailParkingId(null);
    setRoutePlan(null);
    setDirectionsParkingId(id);
  }

  function selectBuilding(id: string) {
    setSelectedBuildingId(id);
    setBuildingPickerOpen(false);
    const target = buildingsList.find((b) => b.id === id);
    if (target) flyTo({ lat: target.lat, lng: target.lng }, 17);
    try {
      window.localStorage.setItem(STORAGE_KEYS.selectedBuilding, id);
    } catch {
      // Bỏ qua
    }
  }

  function clearSelectedBuilding() {
    setSelectedBuildingId(null);
    setBuildingPickerOpen(false);
    try {
      window.localStorage.setItem(STORAGE_KEYS.selectedBuilding, "");
    } catch {
      // Bỏ qua
    }
  }

  function toggleSaveBuilding(id: string) {
    setSavedBuildingIds((ids) => {
      const next = ids.includes(id)
        ? ids.filter((x) => x !== id)
        : [...ids, id];
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.savedBuildings,
          JSON.stringify(next),
        );
      } catch {
        // Bỏ qua
      }
      return next;
    });
  }

  function handleLocateMe() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationErrorVisible(true);
      return;
    }

    if (watchIdRef.current !== null) {
      if (userLocation) flyTo(userLocation, 17);
      return;
    }

    let flewOnce = false;
    setIsTrackingGps(true);
    setLocationErrorVisible(false);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 20),
        };
        setUserLocation(next);
        setLocationErrorVisible(false);
        if (!flewOnce) {
          flewOnce = true;
          flyTo(next, 17);
        }
      },
      () => {
        setIsTrackingGps(false);
        setLocationErrorVisible(true);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 5_000 },
    );
  }

  function markSessionHandled() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.lastParkingSession);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredParkingSession;
        window.localStorage.setItem(
          STORAGE_KEYS.lastParkingSession,
          JSON.stringify({ ...parsed, handled: true }),
        );
      }
    } catch {
      // Bỏ qua
    }
    setReportTarget(null);
  }

  async function answerReport(answer: "fast" | "slow") {
    const target = reportTarget;
    markSessionHandled();
    if (!target) return;
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: target.sessionId,
          parkingId: target.parkingId,
          answer,
        }),
      });
      toast("Cảm ơn bạn đã báo cáo");
      void fetchLiveData();
    } catch {
      toast("Đã ghi nhận báo cáo");
    }
  }

  // ----- Phần đáy (điện thoại) / panel trái (máy tính) -----
  let bottomPanel;
  if (directionsParking) {
    const activeRoute =
      routePlan?.parkingId === directionsParking.id ? routePlan : null;
    bottomPanel = (
      <DirectionsSteps
        rideMinutes={
          userLocation
            ? (activeRoute?.rideMinutes ?? directionsSummary.rideMinutes)
            : null
        }
        walkMinutes={activeRoute?.walkToBuilding.minutes ?? directionsParking.walk.minutes}
        buildingName={selectedBuilding?.name ?? null}
        arriveBefore={
          activeRoute?.arriveBefore ??
          recommendationItems.find((i) => i.parkingId === directionsParking.id)
            ?.arriveBefore ??
          directionsSummary.arriveBefore
        }
        onFinish={() => {
          setDirectionsParkingId(null);
          setRoutePlan(null);
        }}
      />
    );
  } else if (detailParking) {
    bottomPanel = (
      <ParkingDetailSheet
        parking={detailParking}
        updatedLabel={detailParking.updatedLabel}
        buildingName={selectedBuilding?.name ?? null}
        forecast={detailForecast ?? fallbackCrowdForecast}
        onClose={() => setDetailParkingId(null)}
        onDirections={() => startDirections(detailParking.id)}
      />
    );
  } else {
    let sheetOverride;
    if (DEMO_STATE === "loading") {
      sheetOverride = <LoadingSkeleton />;
    } else if (!selectedBuilding) {
      sheetOverride = (
        <EmptyState
          title="Bạn học ở tòa nào?"
          description="Chọn tòa để nhận đề xuất nhà xe phù hợp."
          actionLabel="Chọn tòa học"
          onAction={() => setBuildingPickerOpen(true)}
        />
      );
    }
    bottomPanel = (
      <RecommendationSheet
        snap={sheetSnap}
        onCycleSnap={() => setSheetSnap(NEXT_SNAP[sheetSnap])}
        onSnapChange={setSheetSnap}
        buildingName={selectedBuilding?.name ?? null}
        classTime={classTime}
        items={recommendationItems}
        hiddenFullNames={hiddenFullNames}
        onCardClick={openDetail}
        onDirections={startDirections}
      >
        {sheetOverride}
      </RecommendationSheet>
    );
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden lg:flex">
      {/* ----- Bản đồ (nền) ----- */}
      <div className="absolute inset-0 lg:relative lg:order-2 lg:flex-1">
        <MapView
          parkings={parkings}
          buildings={buildingsList}
          selectedBuildingId={selectedBuildingId}
          selectedParkingId={directionsParkingId ?? detailParkingId ?? previewParkingId}
          userLocation={userLocation}
          focusPoint={focusPoint}
          onParkingClick={(id) => {
            setDetailParkingId(null);
            setPreviewParkingId(id);
          }}
          onBackgroundClick={() => setPreviewParkingId(null)}
          routePoints={activeRoutePoints}
          popup={
            previewParking && {
              id: previewParking.id,
              lat: previewParking.lat,
              lng: previewParking.lng,
              content: (
                <ParkingPreview
                  name={previewParking.name}
                  status={previewParking.status}
                  free={previewParking.free}
                  total={previewParking.total}
                  gateSummary={previewParking.gateSummary}
                  isPrediction={previewParking.isPrediction}
                  buildingName={selectedBuilding?.name ?? null}
                  walkMinutes={previewParking.walk.minutes}
                  onViewDetail={() => openDetail(previewParking.id)}
                />
              ),
            }
          }
        />
      </div>

      {/* ----- Lớp nổi (điện thoại) / panel trái (máy tính) ----- */}
      <aside className="pointer-events-none absolute inset-0 z-30 lg:pointer-events-auto lg:static lg:order-1 lg:flex lg:w-96 lg:shrink-0 lg:flex-col lg:border-r lg:bg-background">
        <div className="pointer-events-auto flex flex-col gap-2 p-3">
          {directionsParking ? (
            <DirectionsBar
              from={userLocation ? "Vị trí của tôi" : directionsParking.name}
              parkingName={directionsParking.name}
              buildingName={selectedBuilding?.name ?? null}
              totalMinutes={
                routePlan?.parkingId === directionsParking.id
                  ? routePlan.totalMinutes
                  : directionsSummary.totalMinutes
              }
              meters={
                routePlan?.parkingId === directionsParking.id
                  ? routePlan.totalMeters
                  : directionsSummary.meters
              }
              onBack={() => {
                setDirectionsParkingId(null);
                setRoutePlan(null);
              }}
            />
          ) : (
            <>
              <TopBar
                buildingName={selectedBuilding?.name ?? null}
                isSaved={
                  selectedBuildingId !== null &&
                  savedBuildingIds.includes(selectedBuildingId)
                }
                onOpenPicker={() => setBuildingPickerOpen(true)}
              />
              <div className="w-fit rounded-xl bg-background/90 px-2 py-1 shadow-sm lg:bg-transparent lg:p-0 lg:shadow-none">
                <ClassTimeChips
                  times={availableClassTimes}
                  value={classTime}
                  onChange={setClassTime}
                />
              </div>
              {reportTarget && (
                <ReportPrompt
                  parkingName={reportTarget.parkingName}
                  onAnswer={(ans) => void answerReport(ans)}
                  onDismiss={markSessionHandled}
                />
              )}
            </>
          )}

          {(DEMO_STATE === "offline" || dataError) && (
            <ErrorState
              title="Không cập nhật được dữ liệu."
              description={`Đang hiện dữ liệu lúc ${lastSuccessTime}.`}
              onRetry={() => void fetchLiveData()}
            />
          )}
          {locationErrorVisible && (
            <ErrorState
              title="Không lấy được vị trí."
              description="Bật định vị trình duyệt hoặc bỏ qua để dùng vị trí mẫu."
              onRetry={handleLocateMe}
              onSkip={() => {
                setUserLocation(defaultUserLocation);
                setLocationErrorVisible(false);
              }}
            />
          )}
        </div>

        {/* Điện thoại: dính đáy màn hình, sheet nấc cao sẽ phủ lên phần trên */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col lg:static lg:min-h-0 lg:flex-1">
          {/* Nút trên bản đồ: nằm ngay trên sheet (điện thoại), góc dưới bản đồ (máy tính) */}
          <div
            className={`pointer-events-none items-end justify-between gap-2 px-3 pb-3 lg:absolute lg:right-4 lg:bottom-4 lg:left-100 lg:flex lg:p-0 ${
              detailParking || sheetSnap === "full" ? "hidden" : "flex"
            }`}
          >
            <div className="pointer-events-auto flex items-center gap-2">
              <MapLegend />
              <LastUpdated time={lastUpdated} />
            </div>
            <div className="pointer-events-auto">
              <LocateButton active={isTrackingGps} onClick={handleLocateMe} />
            </div>
          </div>

          <div className="pointer-events-auto lg:min-h-0 lg:flex-1">{bottomPanel}</div>
        </div>
      </aside>

      <BuildingPicker
        open={buildingPickerOpen}
        onOpenChange={setBuildingPickerOpen}
        buildings={buildingsList}
        selectedId={selectedBuildingId}
        savedIds={savedBuildingIds}
        onSelect={selectBuilding}
        onClearSelection={clearSelectedBuilding}
        onToggleSave={toggleSaveBuilding}
      />
    </main>
  );
}
