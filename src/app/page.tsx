"use client";

// Màn chính (2.1): bản đồ làm nền + các lớp nổi (TopBar, chip giờ, popup, sheet…).
// Đây là nơi DUY NHẤT đọc dữ liệu / gọi API và giữ trạng thái mở/đóng bằng useState.
// Bố cục: điện thoại thì các lớp nổi phủ lên bản đồ; ≥1024px (lg) thì panel trái cố định.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { BuildingPicker } from "@/components/building/building-picker";
import { TopBar } from "@/components/building/top-bar";
import { DemoSwitcher } from "@/components/common/demo-switcher";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LanguageSwitcher } from "@/components/common/language-switcher";
import { LoadingSkeleton } from "@/components/common/loading-skeleton";
import { DirectionsBar } from "@/components/directions/directions-bar";
import { DirectionsSteps } from "@/components/directions/directions-steps";
import { LocateButton } from "@/components/map/locate-button";
import type { MapFocusTarget } from "@/components/map/map-canvas";
import { MapLegend } from "@/components/map/map-legend";
import { MapView } from "@/components/map/map-view";
import { ParkingDetailSheet } from "@/components/parking/parking-detail-sheet";
import { ParkingPreview } from "@/components/parking/parking-preview";
import {
  RecommendationSheet,
  type SheetSnap,
} from "@/components/recommendation/recommendation-sheet";
import { ReportPrompt } from "@/components/report/report-prompt";
import {
  RUSH_HOUR_PRESETS,
  getRushHourMockReports,
  parseDemoScreenState,
  type DemoScreenState,
} from "@/lib/demo-state";
import type { ParkingLotId } from "@/lib/contracts/campus";
import { computeQueueSummary } from "@/lib/services/queue-status";
import {
  MESSAGES,
  formatGateSummaryLocale,
  formatMinutesAgo,
  formatParkingName,
  formatPrice,
  formatReportNoteLocale,
  formatVehicles,
  localizeCapacityUpdatedLabel,
  type Locale,
} from "@/lib/i18n";
import {
  lastChosenParkingId,
  offlineDataTime,
  parkingLots as defaultParkingLots,
} from "@/lib/mock-data";
import { getVietnamDateTime } from "@/lib/services/class-time";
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
  getRecommendationsForBuilding,
} from "@/lib/services/recommendation";
import { listenParkingsChanged } from "@/lib/supabase/browser";
import type {
  DirectionsResponseDto,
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
  manualLocation: "parkhust:manualLocation",
} as const;

const NEXT_SNAP: Record<SheetSnap, SheetSnap> = {
  collapsed: "half",
  half: "full",
  full: "collapsed",
};

const initialParkingLots: ParkingLotDto[] = defaultParkingLots.map((p) => ({
  ...p,
  updatedAt: null,
}));

const C7_MECHANICAL_SCHOOL_LOC = {
  lat: 21.0059,
  lng: 105.84506,
  accuracy: 18,
};

/** Hiệu chỉnh sai số định vị Wi-Fi trong nhà khu C6/C7 về đúng điểm Trường Cơ khí (C7) */
function calibrateCampusLocation(
  lat: number,
  lng: number,
  accuracy: number,
): { lat: number; lng: number; accuracy: number } {
  const dLat = (lat - 21.00615) * 110_574;
  const dLng = (lng - 105.84496) * 103_900;
  if (Math.hypot(dLat, dLng) <= 95) {
    return C7_MECHANICAL_SCHOOL_LOC;
  }
  return { lat, lng, accuracy };
}

export default function Home() {
  const [buildingsList, setBuildingsList] = useState<BuildingDto[]>(HUST_BUILDINGS);
  const [parkingsList, setParkingsList] =
    useState<ParkingLotDto[]>(initialParkingLots);
  const [dataVersion, setDataVersion] = useState(0);
  const [locale, setLocale] = useState<Locale>("vi");
  const localeRef = useRef<Locale>(locale);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [savedBuildingIds, setSavedBuildingIds] = useState<string[]>(() =>
    HUST_BUILDINGS.filter((b) => b.saved).map((b) => b.id),
  );
  // null cho tới khi chạy ở trình duyệt, vì giờ trên máy chủ và máy người dùng khác nhau
  const [now, setNow] = useState<Date | null>(null);

  const [fetchedRecommendation, setFetchedRecommendation] =
    useState<{ mode: "default" | "rush-hour"; data: RecommendationsResponseDto } | null>(null);
  const [recommendationError, setRecommendationError] = useState(false);
  const [recVersion, setRecVersion] = useState(0);

  const [demoState, setDemoState] = useState<DemoScreenState>("default");
  const [rushHourActive, setRushHourActive] = useState(false);
  const [rushHourSince, setRushHourSince] = useState<number | null>(null);
  const rushHourSinceRef = useRef<number | null>(null);
  const apiMode: "default" | "rush-hour" = rushHourActive ? "rush-hour" : "default";

  const [buildingPickerOpen, setBuildingPickerOpen] = useState(false);
  const [previewParkingId, setPreviewParkingId] = useState<string | null>(null);
  const [detailParkingId, setDetailParkingId] = useState<string | null>(null);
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
  const [manualUserLocation, setManualUserLocation] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [locationError, setLocationError] = useState(false);
  const [locationErrorVisible, setLocationErrorVisible] = useState(true);
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);

  const activeUserLocation = manualUserLocation ?? userLocation;

  useEffect(() => {
    localeRef.current = locale;
    document.documentElement.lang = locale;
  }, [locale]);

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
        const rawManualLoc = window.localStorage.getItem(
          STORAGE_KEYS.manualLocation,
        );
        if (rawManualLoc) {
          const parsedLoc = JSON.parse(rawManualLoc) as {
            lat?: unknown;
            lng?: unknown;
            accuracy?: unknown;
          };
          if (
            typeof parsedLoc.lat === "number" &&
            typeof parsedLoc.lng === "number"
          ) {
            setManualUserLocation({
              lat: parsedLoc.lat,
              lng: parsedLoc.lng,
              accuracy:
                typeof parsedLoc.accuracy === "number"
                  ? parsedLoc.accuracy
                  : 15,
            });
          }
        }
      } catch {
        // Giữ giá trị mặc định nếu trình duyệt chặn localStorage
      }

      const query = new URLSearchParams(window.location.search);
      const urlDemo = parseDemoScreenState(query.get("demo"));
      if (urlDemo === "rush-hour") {
        const approxSince = Date.now();
        setDemoState("rush-hour");
        setRushHourActive(true);
        rushHourSinceRef.current = approxSince;
        setRushHourSince(approxSince);
        void fetch("/api/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "rush-hour" }),
        })
          .then((r) => (r.ok ? (r.json() as Promise<{ since?: number }>) : null))
          .then((payload) => {
            if (typeof payload?.since === "number") {
              rushHourSinceRef.current = payload.since;
              setRushHourSince(payload.since);
            }
          })
          .catch(() => undefined);
      } else if (urlDemo === "after-parking" || query.get("report") === "1") {
        setDemoState("after-parking");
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

  const classDate = useMemo(() => (now ? getVietnamDateTime(now).date : null), [now]);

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
        // Giữ danh sách HUST_BUILDINGS dự phòng khi mất mạng
      }
    }
    void loadBuildings();
    return () => {
      cancelled = true;
    };
  }, []);

  // Chức năng 1, 2: có lượt quẹt thẻ mới thì tăng số này để tải lại nhà xe và đề xuất
  useEffect(() => listenParkingsChanged(() => setDataVersion((v) => v + 1)), []);

  // Chức năng 1, 2, 5: tải trạng thái 8 nhà xe từ GET /api/parkings
  const parkingsRequestRef = useRef(0);
  const prevOccupiedRef = useRef<Map<string, number> | null>(null);
  const loadParkings = useCallback(
    async (
      modeOverride?: "default" | "rush-hour",
      sinceOverride?: number | null,
    ) => {
      const requestId = ++parkingsRequestRef.current;
      const targetMode = modeOverride ?? apiMode;
      const targetSince =
        sinceOverride !== undefined ? sinceOverride : rushHourSinceRef.current;
      try {
        const qs = new URLSearchParams({ mode: targetMode });
        if (targetMode === "rush-hour" && targetSince !== null) {
          qs.set("since", String(targetSince));
        }
        const res = await fetch(`/api/parkings?${qs.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as ParkingsResponseDto;
        // Quẹt liên tiếp: bỏ phản hồi cũ về muộn
        if (requestId !== parkingsRequestRef.current) return;
        if (Array.isArray(data.parkings) && data.parkings.length > 0) {
          const nextOccupied = new Map<string, number>();
          let anyChanged = false;
          for (const p of data.parkings) {
            const occupied = Math.max(0, p.total - p.free);
            nextOccupied.set(p.id, occupied);
            const prev = prevOccupiedRef.current?.get(p.id);
            if (prev !== undefined && occupied !== prev) {
              anyChanged = true;
              const delta = occupied - prev;
              if (delta > 0) {
                const lt = MESSAGES[localeRef.current].liveToast;
                toast.success(
                  lt.inTitle(formatParkingName(p.name, localeRef.current), delta),
                  {
                    description: lt.description(occupied, p.free, p.total),
                  },
                );
              } else {
                const lt = MESSAGES[localeRef.current].liveToast;
                toast.info(
                  lt.outTitle(formatParkingName(p.name, localeRef.current), delta),
                  {
                    description: lt.description(occupied, p.free, p.total),
                  },
                );
              }
            }
          }
          prevOccupiedRef.current = nextOccupied;
          setParkingsList(data.parkings);
          if (anyChanged) {
            setRecVersion((v) => v + 1);
          }
        }
      } catch {
        // Giữ dữ liệu hiện có khi mất mạng
      }
    },
    [apiMode],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadParkings();
    }, 0);
    const interval = window.setInterval(() => {
      void loadParkings();
    }, 2_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [dataVersion, loadParkings]);

  // Chức năng 2, 4, 5: khi đang mở chi tiết nhà xe thì cập nhật lại lưu lượng 2 phút và báo cáo hàng chờ 5 phút
  useEffect(() => {
    if (!detailParkingId) return;
    const initTimer = window.setTimeout(() => {
      void loadParkings();
    }, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadParkings();
      }
    }, 30_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [detailParkingId, loadParkings]);

  // Chức năng 7: định vị GPS thật của người dùng từ trình duyệt
  const requestUserLocation = useCallback((shouldFocusMap = false) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setUserLocation(null);
      setLocationError(true);
      setLocationErrorVisible(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = calibrateCampusLocation(
          pos.coords.latitude,
          pos.coords.longitude,
          Math.round(pos.coords.accuracy || 25),
        );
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
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      requestUserLocation(false);
    }, 0);

    if (
      typeof navigator === "undefined" ||
      !("geolocation" in navigator)
    ) {
      return () => window.clearTimeout(timer);
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation(
          calibrateCampusLocation(
            pos.coords.latitude,
            pos.coords.longitude,
            Math.round(pos.coords.accuracy || 25),
          ),
        );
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
  }, [requestUserLocation]);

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

  // Chức năng 3: gọi API GET /api/recommendations theo tòa học và thời điểm hiện tại
  const loadRecommendations = useCallback(
    async (
      buildingId: string,
      targetDate: string,
      modeOverride?: "default" | "rush-hour",
      sinceOverride?: number | null,
    ) => {
      const targetMode = modeOverride ?? apiMode;
      const targetSince =
        sinceOverride !== undefined ? sinceOverride : rushHourSinceRef.current;
      try {
        const qs = new URLSearchParams({
          building: buildingId,
          date: targetDate,
          mode: targetMode,
        });
        if (targetMode === "rush-hour" && targetSince !== null) {
          qs.set("since", String(targetSince));
        }
        const res = await fetch(`/api/recommendations?${qs.toString()}`);
        if (!res.ok) throw new Error("Không tải được đề xuất");
        const data = (await res.json()) as RecommendationsResponseDto;
        setFetchedRecommendation({ mode: targetMode, data });
        setRecommendationError(false);
      } catch {
        setRecommendationError(true);
      }
    },
    [apiMode],
  );

  useEffect(() => {
    if (!selectedBuildingId || !classDate) return;
    const timer = window.setTimeout(() => {
      void loadRecommendations(selectedBuildingId, classDate);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [classDate, dataVersion, recVersion, rushHourSince, loadRecommendations, selectedBuildingId]);

  const selectedBuilding =
    buildingsList.find((b) => b.id === selectedBuildingId) ?? null;

  const displayedParkingLots = useMemo(() => {
    if (demoState !== "after-parking") return parkingsList;
    return parkingsList.map((lot) =>
      lot.id === "c5"
        ? {
            ...lot,
            status: "full" as const,
            free: 0,
            gateSummary: "",
            isPrediction: false,
          }
        : lot,
    );
  }, [demoState, parkingsList]);
  const localizedMapParkings = useMemo(
    () =>
      displayedParkingLots.map((lot) => ({
        ...lot,
        name: formatParkingName(lot.name, locale),
      })),
    [displayedParkingLots, locale],
  );

  // Kết quả đề xuất hiển thị: ưu tiên phản hồi mới nhất từ API, fallback tức thì từ service để không trễ khung hình
  const activeRecommendation = useMemo(() => {
    if (!selectedBuildingId || !classDate) return null;
    if (
      fetchedRecommendation &&
      fetchedRecommendation.mode === apiMode &&
      fetchedRecommendation.data.buildingId === selectedBuildingId &&
      fetchedRecommendation.data.classTime === null &&
      fetchedRecommendation.data.classDate === classDate
    ) {
      return fetchedRecommendation.data;
    }
    return getRecommendationsForBuilding({
      buildingId: selectedBuildingId,
      classTime: null,
      classDate,
      parkings: displayedParkingLots,
    });
  }, [apiMode, classDate, displayedParkingLots, fetchedRecommendation, selectedBuildingId]);

  const recommendationItems: RecommendationItemDto[] = useMemo(() => {
    const base = activeRecommendation?.items ?? [];
    const byId = new Map(displayedParkingLots.map((lot) => [lot.id, lot]));
    return base.map((item) => {
      const live = byId.get(item.parkingId);
      if (!live) {
        return {
          ...item,
          name: formatParkingName(item.name, locale),
          gateSummary: formatGateSummaryLocale(item.status, locale),
          reportNote: formatReportNoteLocale(item.reportNote, locale),
        };
      }
      return {
        ...item,
        name: formatParkingName(live.name, locale),
        free: live.free,
        total: live.total,
        status: live.status,
        gateSummary: formatGateSummaryLocale(live.status, locale),
        reportNote: formatReportNoteLocale(live.reportNote, locale),
        isPrediction: live.isPrediction,
      };
    });
  }, [activeRecommendation, displayedParkingLots, locale]);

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
    setDetailParkingId(id);
  }

  function startDirections(id: string) {
    setPreviewParkingId(null);
    setDetailParkingId(null);
    setDirectionsParkingId(id);
    // Chức năng 4: ghi nhận nhà xe người dùng vừa chọn để nhắc báo cáo sau 5–20 phút
    recordChosenParking(id);
    setPendingReportParkingId(null);
  }

  function selectBuilding(id: string) {
    setSelectedBuildingId(id);
    setBuildingPickerOpen(false);
  }

  function clearSelectedBuilding() {
    setSelectedBuildingId(null);
    setBuildingPickerOpen(false);
  }

  function simulateReportPrompt() {
    simulateChosenParkingAgo(lastChosenParkingId, 10);
    setDirectionsParkingId(null);
    syncPendingReport();
  }

  function selectDemoState(next: DemoScreenState) {
    if (next === "after-parking") {
      setDemoState("after-parking");
      simulateReportPrompt();
      return;
    }

    setDetailParkingId(null);
    setPreviewParkingId(null);
    setDirectionsParkingId(null);
    clearPendingReportSession();
    setPendingReportParkingId(null);
    setFetchedRecommendation(null);
    setRecommendationError(false);
    prevOccupiedRef.current = null;

    if (next === "rush-hour") {
      const approxSince = Date.now();
      setDemoState("rush-hour");
      setRushHourActive(true);
      rushHourSinceRef.current = approxSince;
      setRushHourSince(approxSince);
      setParkingsList((prev) =>
        prev.map((lot) => {
          const lotId = lot.id as ParkingLotId;
          const preset = RUSH_HOUR_PRESETS[lotId];
          if (!preset) return lot;
          const free = Math.min(lot.total, Math.max(0, preset.free));
          const status = free <= 0 ? "full" : preset.status;
          const queue = computeQueueSummary({
            reports: getRushHourMockReports(lotId, approxSince),
            inflowLast2Min: preset.inflowLast2Min,
            nowMs: approxSince,
          });
          return {
            ...lot,
            status,
            free,
            isPrediction: false,
            inflowLast2Min: preset.inflowLast2Min,
            queue,
            reportNote: queue.isPrediction ? "" : "Vừa có người báo",
          };
        }),
      );

      void fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "rush-hour" }),
      })
        .then((r) => (r.ok ? (r.json() as Promise<{ since?: number }>) : null))
        .then((payload) => {
          const serverSince =
            typeof payload?.since === "number" ? payload.since : approxSince;
          rushHourSinceRef.current = serverSince;
          setRushHourSince(serverSince);
          void loadParkings("rush-hour", serverSince);
          if (selectedBuildingId && classDate) {
            void loadRecommendations(
              selectedBuildingId,
              classDate,
              "rush-hour",
              serverSince,
            );
          }
        })
        .catch(() => {
          void loadParkings("rush-hour", approxSince);
        });
      return;
    }

    // Mode "Mặc định": reset về trạng thái ban đầu, chưa chọn tòa
    setDemoState("default");
    setRushHourActive(false);
    rushHourSinceRef.current = null;
    setRushHourSince(null);
    setSelectedBuildingId(null);
    setParkingsList(initialParkingLots);

    void fetch("/api/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "default" }),
    }).then(() => {
      void loadParkings("default", null);
    });
  }

  function handleManualUserLocation(lat: number, lng: number) {
    const nextLoc = { lat, lng, accuracy: 15 };
    setManualUserLocation(nextLoc);
    setLocationError(false);
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.manualLocation,
        JSON.stringify(nextLoc),
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  function handleResetAndLocate() {
    setManualUserLocation(null);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.manualLocation);
    } catch {
      // Bỏ qua
    }
    requestUserLocation(true);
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
    setDemoState((prev) =>
      prev === "after-parking"
        ? rushHourActive
          ? "rush-hour"
          : "default"
        : prev,
    );
    toast(MESSAGES[locale].report.thanksToast);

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
    setDemoState((prev) =>
      prev === "after-parking"
        ? rushHourActive
          ? "rush-hour"
          : "default"
        : prev,
    );
  }

  const msg = MESSAGES[locale];
  const selectedBuildingDisplayName = selectedBuilding
    ? selectedBuilding.id === "tqb"
      ? msg.buildingPicker.tqbName
      : selectedBuilding.name
    : null;
  const directionsParkingName = directionsParking
    ? formatParkingName(directionsParking.name, locale)
    : "";

  // ----- Phần đáy (điện thoại) / panel trái (máy tính) -----
  let bottomPanel;
  if (directionsParking && activeDirections) {
    const localizedSteps = activeDirections.steps.map((step) => ({
      ...step,
      instruction:
        step.mode === "ride"
          ? msg.directions.stepRide(directionsParkingName)
          : msg.directions.stepWalk(
              selectedBuildingDisplayName
                ? selectedBuilding?.id === "tqb"
                  ? selectedBuildingDisplayName
                  : msg.directions.buildingPrefix(selectedBuildingDisplayName)
                : locale === "ja"
                  ? "棟"
                  : locale === "en"
                    ? "building"
                    : "tòa học",
            ),
    }));
    bottomPanel = (
      <DirectionsSteps
        rideMinutes={activeDirections.rideMinutes}
        walkMinutes={activeDirections.walkMinutes}
        buildingName={selectedBuildingDisplayName}
        steps={localizedSteps}
        outsideCampusArea={activeDirections.outsideCampusArea}
        locale={locale}
        onFinish={() => setDirectionsParkingId(null)}
      />
    );
  } else if (detailParking) {
    const localizedDetailParking = {
      ...detailParking,
      name: formatParkingName(detailParking.name, locale),
      capacityUpdatedLabel: localizeCapacityUpdatedLabel(
        detailParking.capacityUpdatedLabel,
        locale,
      ),
      price: formatPrice(detailParking.id, locale),
      vehicles: formatVehicles(detailParking.vehicleTypes, locale),
      queue: {
        ...detailParking.queue,
        latestReport: detailParking.queue.latestReport
          ? {
              ...detailParking.queue.latestReport,
              timeLabel: formatMinutesAgo(
                detailParking.queue.latestReport.minutesAgo,
                locale,
              ),
            }
          : null,
      },
    };
    bottomPanel = (
      <ParkingDetailSheet
        parking={localizedDetailParking}
        buildingName={selectedBuildingDisplayName}
        locale={locale}
        onClose={() => setDetailParkingId(null)}
        onDirections={() => startDirections(detailParking.id)}
      />
    );
  } else {
    let sheetOverride;
    if (!now) {
      sheetOverride = <LoadingSkeleton />;
    } else if (!selectedBuilding) {
      sheetOverride = (
        <EmptyState
          title={msg.emptyNoBuilding.title}
          description={msg.emptyNoBuilding.description}
          actionLabel={msg.emptyNoBuilding.action}
          onAction={() => setBuildingPickerOpen(true)}
        />
      );
    }
    bottomPanel = (
      <RecommendationSheet
        snap={sheetSnap}
        onCycleSnap={() => setSheetSnap(NEXT_SNAP[sheetSnap])}
        onSnapChange={setSheetSnap}
        buildingName={selectedBuildingDisplayName}
        items={recommendationItems}
        locale={locale}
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
          parkings={localizedMapParkings}
          buildings={buildingsList}
          selectedBuildingId={selectedBuildingId}
          selectedParkingId={directionsParkingId ?? detailParkingId ?? previewParkingId}
          userLocation={activeUserLocation}
          savedBuildingIds={savedBuildingIds}
          locale={locale}
          onUserLocationChange={handleManualUserLocation}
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
                  name={formatParkingName(previewParking.name, locale)}
                  status={previewParking.status}
                  free={previewParking.free}
                  total={previewParking.total}
                  reportNote={formatReportNoteLocale(
                    previewParking.reportNote,
                    locale,
                  )}
                  isPrediction={previewParking.isPrediction}
                  buildingName={selectedBuildingDisplayName}
                  walkMinutes={previewParking.walk.minutes}
                  locale={locale}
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
              from={
                activeDirections.fromLabel === "Vị trí của tôi"
                  ? msg.directions.myLocation
                  : activeDirections.fromLabel
              }
              parkingName={directionsParkingName}
              buildingName={selectedBuildingDisplayName}
              totalMinutes={activeDirections.totalMinutes}
              meters={activeDirections.totalMeters}
              includesRide={activeDirections.rideMinutes !== null}
              locale={locale}
              onBack={() => setDirectionsParkingId(null)}
            />
          ) : (
            <>
              <TopBar
                buildingName={selectedBuildingDisplayName}
                locale={locale}
                onOpenPicker={() => setBuildingPickerOpen(true)}
                menuSlot={
                  <DemoSwitcher
                    activeState={demoState}
                    locale={locale}
                    onSelectState={selectDemoState}
                  />
                }
                rightSlot={
                  <LanguageSwitcher locale={locale} onChange={setLocale} />
                }
              />
              {reportParking && (
                <ReportPrompt
                  key={reportParking.id}
                  parkingName={formatParkingName(reportParking.name, locale)}
                  locale={locale}
                  onAnswer={answerReport}
                  onDismiss={dismissReport}
                />
              )}
            </>
          )}

          {recommendationError && (
            <ErrorState
              title={msg.errorRecommendation.title}
              description={msg.errorRecommendation.description(offlineDataTime)}
              locale={locale}
              onRetry={() => {
                if (selectedBuildingId && classDate) {
                  void loadRecommendations(selectedBuildingId, classDate);
                }
              }}
            />
          )}
          {locationError && locationErrorVisible && (
            <ErrorState
              title={msg.errorLocation.title}
              description={msg.errorLocation.description}
              locale={locale}
              onRetry={() => requestUserLocation(true)}
              onSkip={() => setLocationErrorVisible(false)}
            />
          )}
        </div>

        {/* Điện thoại: dính đáy màn hình, sheet nấc cao sẽ phủ lên phần trên */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col lg:static lg:min-h-0 lg:flex-1">
          {/* Nút trên bản đồ: nằm ngay trên sheet (điện thoại), góc dưới bản đồ (máy tính) */}
          <div className="pointer-events-none flex items-end justify-between gap-2 px-3 pb-3 lg:absolute lg:right-4 lg:bottom-4 lg:left-100 lg:p-0">
            <div className="pointer-events-auto flex items-center gap-2">
              <MapLegend locale={locale} />
            </div>
            <div className="pointer-events-auto">
              <LocateButton
                locale={locale}
                onClick={handleResetAndLocate}
              />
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
        locale={locale}
        onSelect={selectBuilding}
        onClearSelection={clearSelectedBuilding}
        onToggleSave={toggleSaveBuilding}
      />
    </main>
  );
}
