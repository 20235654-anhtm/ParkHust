"use client";

// Màn chính (2.1): bản đồ thật (OpenStreetMap) làm nền + các lớp nổi.
// Đây là nơi DUY NHẤT gọi API (/api/parkings, /api/buildings, /api/recommendations,
// /api/directions, /api/parkings/[id]/forecast, /api/reports) và giữ state màn hình.
// Bố cục: điện thoại phủ lên bản đồ; từ lg (≥1024px) panel trái cố định rộng w-96.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { BuildingPicker } from "@/components/building/building-picker";
import { TopBar } from "@/components/building/top-bar";
import { DemoSwitcher } from "@/components/common/demo-switcher";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingSkeleton } from "@/components/common/loading-skeleton";
import { DirectionsBar } from "@/components/directions/directions-bar";
import { DirectionsSteps } from "@/components/directions/directions-steps";
import { LastUpdated } from "@/components/map/last-updated";
import { LocateButton } from "@/components/map/locate-button";
import type { MapFocusTarget } from "@/components/map/map-canvas";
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
  parseDemoScreenState,
  type DemoScreenState,
} from "@/lib/demo-state";
import {
  crowdForecast,
  lastChosenParkingId,
  lastUpdated as defaultLastUpdated,
  offlineDataTime,
  parkingLots as defaultParkingLots,
  predictionLabel as defaultPredictionLabel,
} from "@/lib/mock-data";
import {
  getClassTimeOptions,
  getVietnamDateTime,
  hasPassed,
  isLongStarted,
  toClassTimeOption,
} from "@/lib/services/class-time";
import { computeCampusDirections } from "@/lib/services/directions";
import {
  clearPendingReportSession,
  evaluatePendingReport,
  markPendingReportStatus,
  readPendingReportSession,
  recordChosenParking,
  simulateChosenParkingAgo,
  type ReportAnswer,
} from "@/lib/services/parking-report";
import {
  HUST_BUILDINGS,
  estimateWalkToBuilding,
  getArriveBefore,
  getRecommendationsForBuilding,
  putReachableFirst,
} from "@/lib/services/recommendation";
import { listenParkingsChanged } from "@/lib/supabase/browser";
import type {
  DirectionsResponseDto,
  ParkingForecastResponseDto,
  ParkingLotDto,
  ParkingsResponseDto,
} from "@/types/parking";
import type {
  BuildingDto,
  RecommendationItemDto,
  RecommendationsResponseDto,
} from "@/types/recommendation";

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

const initialParkingLots: ParkingLotDto[] = defaultParkingLots.map((p) => ({
  ...p,
  updatedAt: null,
}));

export default function Home() {
  const [buildingsList, setBuildingsList] = useState<BuildingDto[]>(HUST_BUILDINGS);
  const [parkingsList, setParkingsList] =
    useState<ParkingLotDto[]>(initialParkingLots);
  const [dataVersion, setDataVersion] = useState(0);
  const [lastUpdatedText, setLastUpdatedText] = useState(defaultLastUpdated);
  const [predictionLabelText, setPredictionLabelText] = useState(
    defaultPredictionLabel,
  );
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>("d8");
  const [savedBuildingIds, setSavedBuildingIds] = useState<string[]>(() =>
    HUST_BUILDINGS.filter((b) => b.saved).map((b) => b.id),
  );
  // null cho tới khi chạy ở trình duyệt, vì giờ trên máy chủ và máy người dùng khác nhau
  const [now, setNow] = useState<Date | null>(null);
  const [pickedClassKey, setPickedClassKey] = useState<string | null>(null);
  const [customClassTime, setCustomClassTime] = useState<string | null>(null);

  const [fetchedRecommendation, setFetchedRecommendation] =
    useState<RecommendationsResponseDto | null>(null);
  const [detailForecast, setDetailForecast] = useState<ForecastView | null>(null);
  const [routePlan, setRoutePlan] = useState<RoutePlanDto | null>(null);

  const [demoState, setDemoState] = useState<DemoScreenState>("normal");
  const [forcePrediction, setForcePrediction] = useState(false);
  const lastBuildingIdRef = useRef<string>("d8");

  const [buildingPickerOpen, setBuildingPickerOpen] = useState(false);
  const [previewParkingId, setPreviewParkingId] = useState<string | null>(null);
  const [detailParkingId, setDetailParkingId] = useState<string | null>(null);
  const [detailForecast, setDetailForecast] =
    useState<ParkingForecastResponseDto | null>(null);
  const [directionsParkingId, setDirectionsParkingId] = useState<string | null>(null);
  const [fetchedDirections, setFetchedDirections] =
    useState<DirectionsResponseDto | null>(null);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("collapsed");
  const [pendingReportParkingId, setPendingReportParkingId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [locationError, setLocationError] = useState(false);
  const [locationErrorVisible, setLocationErrorVisible] = useState(true);
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);

  const isNoLocationDemo = demoState === "no-location";
  const activeUserLocation = isNoLocationDemo ? null : userLocation;

  const syncPendingReport = useCallback((): number | null => {
    const evaluation = evaluatePendingReport(readPendingReportSession());
    if (evaluation.expired) {
      clearPendingReportSession();
    }
    setPendingReportParkingId(evaluation.visible ? evaluation.parkingId : null);
    return evaluation.remainingToShowMs;
  }, []);

  // Chức năng 3 + 4 + Test: khôi phục tòa từ localStorage, áp dụng ?demo=... và kiểm tra nhắc báo cáo
  useEffect(() => {
    let reportDelayTimer: number | null = null;

    const scheduleReportSync = () => {
      if (reportDelayTimer !== null) {
        window.clearTimeout(reportDelayTimer);
        reportDelayTimer = null;
      }
      const remainingMs = syncPendingReport();
      if (remainingMs !== null) {
        reportDelayTimer = window.setTimeout(() => {
          syncPendingReport();
        }, remainingMs + 50);
      }
    };

    const initTimer = window.setTimeout(() => {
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
          if (rawSelected) lastBuildingIdRef.current = rawSelected;
          setSelectedBuildingId(rawSelected || null);
        }
      } catch {
        // Giữ mặc định nếu trình duyệt chặn localStorage
      }

      const query = new URLSearchParams(window.location.search);
      const urlDemo = parseDemoScreenState(query.get("demo"));
      if (urlDemo) {
        setDemoState(urlDemo);
        if (urlDemo === "no-building") {
          setSelectedBuildingId(null);
        }
      }
      if (query.get("prediction") === "1") {
        setForcePrediction(true);
      }
      if (query.get("report") === "1") {
        simulateChosenParkingAgo(lastChosenParkingId, 10);
      }

      scheduleReportSync();
    }, 0);

    const handleReturnToPage = () => {
      if (document.visibilityState === "visible") {
        scheduleReportSync();
      }
    };

    window.addEventListener("focus", handleReturnToPage);
    document.addEventListener("visibilitychange", handleReturnToPage);

    return () => {
      window.clearTimeout(initTimer);
      if (reportDelayTimer !== null) {
        window.clearTimeout(reportDelayTimer);
      }
      window.removeEventListener("focus", handleReturnToPage);
      document.removeEventListener("visibilitychange", handleReturnToPage);
    };
  }, [syncPendingReport]);

  // Chức năng 3: cập nhật giờ hiện tại mỗi phút và khi quay lại tab để đổi 2 giờ vào lớp
  useEffect(() => {
    const syncNow = () => {
      if (document.visibilityState === "visible") setNow(new Date());
    };
    const initTimer = window.setTimeout(() => setNow(new Date()), 0);
    const interval = window.setInterval(syncNow, 60_000);
    document.addEventListener("visibilitychange", syncNow);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", syncNow);
    };
  }, []);

  // Giữ giờ người dùng đã tự bấm; khi giờ đó không còn hiện nữa thì về giờ chọn sẵn
  const classTimeChoices = useMemo(
    () => (now ? getClassTimeOptions(now) : null),
    [now],
  );
  const customClass =
    now && customClassTime ? toClassTimeOption(customClassTime, now) : null;
  const selectedClass =
    classTimeChoices?.options.find((o) => o.key === pickedClassKey) ??
    (customClass?.key === pickedClassKey ? customClass : null) ??
    classTimeChoices?.options.find((o) => o.key === classTimeChoices.defaultKey) ??
    null;
  const classTime = selectedClass?.time ?? null;
  const classDate = useMemo(() => (now ? getVietnamDateTime(now).date : null), [now]);
  const classStarted = selectedClass?.started ?? false;

  // Chức năng 3: tải danh sách tòa học từ GET /api/buildings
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

  // Chức năng 1, 2: có lượt quẹt thẻ mới thì tăng số này để tải lại nhà xe và đề xuất
  useEffect(() => listenParkingsChanged(() => setDataVersion((v) => v + 1)), []);

  // Chức năng 1, 2, 5: tải trạng thái 7 nhà xe từ GET /api/parkings
  const parkingsRequestRef = useRef(0);
  const loadParkings = useCallback(async () => {
    const requestId = ++parkingsRequestRef.current;
    try {
      const res = await fetch("/api/parkings");
      if (!res.ok) return;
      const data = (await res.json()) as ParkingsResponseDto;
      // Quẹt liên tiếp: bỏ phản hồi cũ về muộn
      if (requestId !== parkingsRequestRef.current) return;
      if (Array.isArray(data.parkings) && data.parkings.length > 0) {
        setParkingsList(data.parkings);
        setLastUpdatedText(data.lastUpdated);
        setPredictionLabelText(data.predictionLabel);
      }
    } catch {
      // Giữ dữ liệu hiện có khi mất mạng
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadParkings();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [dataVersion, loadParkings]);

  // Chức năng 5: tải mức đông dự đoán theo thứ & khung giờ khi mở chi tiết nhà xe
  useEffect(() => {
    if (!detailParkingId) return;
    let cancelled = false;
    async function loadForecast(parkingId: string) {
      try {
        const res = await fetch(`/api/parkings/${parkingId}/forecast`);
        if (!res.ok) return;
        const data = (await res.json()) as ParkingForecastResponseDto;
        if (!cancelled) {
          setDetailForecast(data);
        }
      } catch {
        // Fallback về crowdForecast mẫu
      }
    }
    void loadForecast(detailParkingId);
    return () => {
      cancelled = true;
    };
  }, [detailParkingId]);

  // Chức năng 7: định vị GPS thật của người dùng từ trình duyệt
  const requestUserLocation = useCallback((shouldFocusMap = false) => {
    if (isNoLocationDemo) {
      setUserLocation(null);
      setLocationError(true);
      setLocationErrorVisible(true);
      return;
    }
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setUserLocation(null);
      setLocationError(true);
      setLocationErrorVisible(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 25),
        };
        setUserLocation(nextLoc);
        setLocationError(false);
        if (shouldFocusMap) {
          setFocusTarget({
            lat: nextLoc.lat,
            lng: nextLoc.lng,
            zoom: 18,
            key: Date.now(),
          });
        }
      },
      () => {
        setUserLocation(null);
        setLocationError(true);
        setLocationErrorVisible(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }, [isNoLocationDemo]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      requestUserLocation(false);
    }, 0);

    if (
      isNoLocationDemo ||
      typeof navigator === "undefined" ||
      !("geolocation" in navigator)
    ) {
      return () => window.clearTimeout(timer);
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 25),
        });
        setLocationError(false);
      },
      () => {
        // Không ghi đè nếu đã có vị trí trước đó; lỗi ban đầu do getCurrentPosition xử lý
      },
      { enableHighAccuracy: true, maximumAge: 30000 },
    );

    return () => {
      window.clearTimeout(timer);
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isNoLocationDemo, requestUserLocation]);

  // Chức năng 6 & 7: gọi API /api/directions khi bật chỉ đường
  useEffect(() => {
    if (!directionsParkingId) return;
    let cancelled = false;
    async function loadDirections(parkingId: string) {
      try {
        const qs = new URLSearchParams({ parking: parkingId });
        if (selectedBuildingId) qs.set("building", selectedBuildingId);
        if (activeUserLocation) {
          qs.set("fromLat", String(activeUserLocation.lat));
          qs.set("fromLng", String(activeUserLocation.lng));
        }
        const res = await fetch(`/api/directions?${qs.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as DirectionsResponseDto;
        if (!cancelled) {
          setFetchedDirections(data);
        }
      } catch {
        // Fallback sang computeCampusDirections ở client
      }
    }
    void loadDirections(directionsParkingId);
    return () => {
      cancelled = true;
    };
  }, [activeUserLocation, directionsParkingId, selectedBuildingId]);

  // Chức năng 3: gọi API GET /api/recommendations khi đổi tòa học hoặc giờ vào lớp
  const loadRecommendations = useCallback(
    async (buildingId: string, targetTime: string | null, targetDate: string) => {
      try {
        const qs = new URLSearchParams({
          building: buildingId,
          date: targetDate,
        });
        // Không có giờ vào lớp: hỏi nhà xe phù hợp lúc này
        if (targetTime) qs.set("time", targetTime);
        const res = await fetch(`/api/recommendations?${qs.toString()}`);
        if (!res.ok) throw new Error("Không tải được đề xuất");
        const data = (await res.json()) as RecommendationsResponseDto;
        setFetchedRecommendation(data);
        setRecommendationError(false);
      } catch {
        setRecommendationError(true);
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
    if (!selectedBuildingId || !classDate) return;
    const timer = window.setTimeout(() => {
      void loadRecommendations(selectedBuildingId, classTime, classDate);
    }, 0);
    return () => window.clearTimeout(timer);
    // classStarted: tới giờ vào lớp thì tải lại, chuyển từ dự đoán sang số hiện tại
  }, [classDate, classStarted, classTime, dataVersion, loadRecommendations, selectedBuildingId]);

  const selectedBuilding =
    buildingsList.find((b) => b.id === selectedBuildingId) ?? null;

  const findParking = useCallback(
    (id: string | null) => parkings.find((p) => p.id === id),
    [parkings],
  );

  const activeRecommendation = useMemo(() => {
    if (!selectedBuildingId || !classDate) return null;
    if (
      fetchedRecommendation &&
      fetchedRecommendation.buildingId === selectedBuildingId &&
      fetchedRecommendation.classTime === classTime &&
      fetchedRecommendation.classDate === classDate
    ) {
      return fetchedRecommendation;
    }
    return getRecommendationsForBuilding({
      buildingId: selectedBuildingId,
      classTime,
      classDate,
    });
  }, [classDate, classTime, fetchedRecommendation, selectedBuildingId]);

  const displayedParkingLots = useMemo(
    () =>
      forcePrediction
        ? parkingsList.map((lot) => ({ ...lot, isPrediction: true }))
        : parkingsList,
    [forcePrediction, parkingsList],
  );

  const recommendationItems: RecommendationItemDto[] = useMemo(() => {
    const base = activeRecommendation?.items ?? [];
    return forcePrediction
      ? base.map((item) => ({ ...item, isPrediction: true }))
      : base;
  }, [activeRecommendation, forcePrediction]);

  function findParking(id: string | null) {
    return displayedParkingLots.find((p) => p.id === id);
  }

  // Đồng bộ thời gian đi bộ từ nhà xe tới tòa đang chọn cho popup & chi tiết
  function withWalkToSelectedBuilding(parking: ParkingLotDto | undefined) {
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
  const reportParking = findParking(pendingReportParkingId);

  const activeDirections = useMemo(() => {
    if (!directionsParkingId) return null;
    if (
      fetchedDirections &&
      fetchedDirections.parkingId === directionsParkingId &&
      fetchedDirections.buildingId === selectedBuildingId &&
      fetchedDirections.hasUserLocation === Boolean(activeUserLocation)
    ) {
      return fetchedDirections;
    }
    return computeCampusDirections({
      parkingId: directionsParkingId,
      buildingId: selectedBuildingId,
      userLocation: activeUserLocation,
    });
  }, [
    activeUserLocation,
    directionsParkingId,
    fetchedDirections,
    selectedBuildingId,
  ]);

  function openDetail(id: string) {
    const target = findParking(id);
    if (target) {
      setFocusTarget({
        lat: target.lat,
        lng: target.lng,
        zoom: 18,
        key: Date.now(),
      });
    }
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
    // Chức năng 4: ghi nhận nhà xe người dùng vừa chọn để nhắc báo cáo sau 5–20 phút
    recordChosenParking(id);
    setPendingReportParkingId(null);
  }

  function selectBuilding(id: string) {
    lastBuildingIdRef.current = id;
    setSelectedBuildingId(id);
    if (demoState === "no-building") {
      setDemoState("normal");
    }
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

  function selectDemoState(next: DemoScreenState) {
    setDemoState(next);
    if (next === "no-building") {
      if (selectedBuildingId) {
        lastBuildingIdRef.current = selectedBuildingId;
      }
      setSelectedBuildingId(null);
    } else if (!selectedBuildingId) {
      setSelectedBuildingId(lastBuildingIdRef.current || "d8");
    }

    if (next === "no-location") {
      setLocationErrorVisible(true);
    }
  }

  function simulateReportPrompt() {
    const targetId =
      directionsParkingId ??
      detailParkingId ??
      previewParkingId ??
      recommendationItems.find((item) => item.rank === 1)?.parkingId ??
      lastChosenParkingId;
    simulateChosenParkingAgo(targetId, 10);
    setDirectionsParkingId(null);
    syncPendingReport();
  }

  function resetDemoState() {
    setDemoState("normal");
    setForcePrediction(false);
    setLocationErrorVisible(true);
    setRecommendationError(false);
    setDirectionsParkingId(null);
    setDetailParkingId(null);
    setPreviewParkingId(null);
    clearPendingReportSession();
    setPendingReportParkingId(null);
    if (!selectedBuildingId) {
      setSelectedBuildingId(lastBuildingIdRef.current || "d8");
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

  function answerReport(answer: ReportAnswer) {
    const targetParkingId = pendingReportParkingId;
    markPendingReportStatus("answered");
    setPendingReportParkingId(null);
    toast("Cảm ơn bạn đã báo cáo");

    if (!targetParkingId) return;
    void fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parkingId: targetParkingId, answer }),
    })
      .then(() => loadParkings())
      .catch(() => {
        // Giữ trải nghiệm mượt nếu đang ngoại tuyến hoặc ở chế độ demo
      });
  }

  function dismissReport() {
    markPendingReportStatus("dismissed");
    setPendingReportParkingId(null);
  }

  // Nhập trúng một trong 2 giờ đang hiện thì chọn luôn chip đó, không thêm chip trùng
  function pickCustomClassTime(time: string) {
    const current = new Date();
    const { key } = toClassTimeOption(time, current);
    const isSuggested = getClassTimeOptions(current).options.some((o) => o.key === key);
    setNow(current);
    setCustomClassTime(isSuggested ? null : time);
    setPickedClassKey(key);
  }

  // Đã qua giờ "Có mặt trước" thì nhắc đi ngay; lớp vào lâu rồi thì thôi không nhắc
  function toArrival(arriveBefore: string | null) {
    if (!now || !arriveBefore || !classDate || !classTime || isLongStarted(classTime, now)) {
      return { arriveBefore: null, isLate: false };
    }
    return { arriveBefore, isLate: hasPassed(classDate, arriveBefore, now) };
  }

  // ----- Phần đáy (điện thoại) / panel trái (máy tính) -----
  let bottomPanel;
  if (directionsParking && activeDirections) {
    bottomPanel = (
      <DirectionsSteps
        rideMinutes={activeDirections.rideMinutes}
        walkMinutes={activeDirections.walkMinutes}
        buildingName={selectedBuilding?.name ?? null}
        {...toArrival(
          getArriveBefore(directionsParking, directionsParking.walk.minutes, classTime),
        )}
        steps={activeDirections.steps}
        outsideCampusArea={activeDirections.outsideCampusArea}
        onFinish={() => setDirectionsParkingId(null)}
      />
    );
  } else if (detailParking) {
    const activeForecast =
      detailForecast && detailForecast.parkingId === detailParking.id
        ? detailForecast
        : crowdForecast;
    const isForecastPrediction =
      detailParking.isPrediction || activeForecast.isPrediction;
    bottomPanel = (
      <ParkingDetailSheet
        parking={detailParking}
        updatedLabel={
          detailParking.isPrediction
            ? (detailForecast?.predictionLabel ?? predictionLabelText)
            : `Cập nhật ${lastUpdatedText}`
        }
        buildingName={selectedBuilding?.name ?? null}
        forecast={{
          dayLabel: activeForecast.dayLabel,
          isPrediction: isForecastPrediction,
          currentHour: activeForecast.currentHour,
          hours: activeForecast.hours,
        }}
        onClose={() => setDetailParkingId(null)}
        onDirections={() => startDirections(detailParking.id)}
      />
    );
  } else {
    let sheetOverride;
    if (demoState === "loading" || !now) {
      sheetOverride = <LoadingSkeleton />;
    } else if (demoState === "no-building" || !selectedBuilding) {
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
        items={putReachableFirst(
          recommendationItems.map((item) => ({
            ...item,
            ...toArrival(item.arriveBefore),
          })),
        )}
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
          parkings={displayedParkingLots}
          buildings={buildingsList}
          selectedBuildingId={selectedBuildingId}
          selectedParkingId={directionsParkingId ?? detailParkingId ?? previewParkingId}
          userLocation={activeUserLocation}
          savedBuildingIds={savedBuildingIds}
          onBuildingClick={selectBuilding}
          onParkingClick={(id) => {
            setDetailParkingId(null);
            setPreviewParkingId(id);
          }}
          onBackgroundClick={() => setPreviewParkingId(null)}
          routePoints={activeDirections?.allPoints ?? null}
          ridePoints={activeDirections?.ridePoints ?? null}
          walkPoints={activeDirections?.walkPoints ?? null}
          focusTarget={focusTarget}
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
                  reportNote={previewParking.reportNote}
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
          {directionsParking && activeDirections ? (
            <DirectionsBar
              from={activeDirections.fromLabel}
              parkingName={directionsParking.name}
              buildingName={selectedBuilding?.name ?? null}
              totalMinutes={activeDirections.totalMinutes}
              meters={activeDirections.totalMeters}
              includesRide={activeDirections.rideMinutes !== null}
              onBack={() => setDirectionsParkingId(null)}
            />
          ) : (
            <>
              <TopBar
                buildingName={selectedBuilding?.name ?? null}
                onOpenPicker={() => setBuildingPickerOpen(true)}
                menuSlot={
                  <DemoSwitcher
                    activeState={demoState}
                    forcePrediction={forcePrediction}
                    reportVisible={Boolean(reportParking)}
                    onSelectState={selectDemoState}
                    onTogglePrediction={() => setForcePrediction((prev) => !prev)}
                    onSimulateReport={simulateReportPrompt}
                    onReset={resetDemoState}
                  />
                }
              />
              {classTimeChoices && (
                <div className="w-fit rounded-xl bg-background/90 px-2 py-1 shadow-sm lg:bg-transparent lg:p-0 lg:shadow-none">
                  <ClassTimeChips
                    options={classTimeChoices.options}
                    value={selectedClass?.key ?? null}
                    onChange={setPickedClassKey}
                    custom={customClass}
                    onCustomTime={pickCustomClassTime}
                  />
                </div>
              )}
              {reportParking && (
                <ReportPrompt
                  key={reportParking.id}
                  parkingName={reportParking.name}
                  onAnswer={answerReport}
                  onDismiss={dismissReport}
                />
              )}
            </>
          )}

          {(demoState === "offline" || recommendationError) && (
            <ErrorState
              title="Không cập nhật được dữ liệu."
              description={`Đang hiện dữ liệu lúc ${offlineDataTime}.`}
              onRetry={() => {
                if (selectedBuildingId && classDate) {
                  void loadRecommendations(selectedBuildingId, classTime, classDate);
                }
              }}
            />
          )}
          {(isNoLocationDemo || locationError) &&
            locationErrorVisible && (
              <ErrorState
                title="Không lấy được vị trí."
                description="Bật định vị hoặc chọn điểm xuất phát trên bản đồ."
                onRetry={() => requestUserLocation(true)}
                onSkip={() => setLocationErrorVisible(false)}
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
              <LastUpdated time={lastUpdatedText} />
            </div>
            <div className="pointer-events-auto">
              <LocateButton onClick={() => requestUserLocation(true)} />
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
