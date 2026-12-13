"use client";

// Màn chính (2.1): bản đồ OpenStreetMap làm nền + các lớp nổi (TopBar, chip giờ, popup, sheet…).
// Đây là nơi DUY NHẤT gọi API, lưu localStorage và giữ trạng thái giao diện bằng useState.
// Bố cục: điện thoại thì các lớp nổi phủ lên bản đồ; ≥1024px (lg) thì panel trái cố định.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { BuildingPicker } from "@/components/building/building-picker";
import { TopBar } from "@/components/building/top-bar";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingSkeleton } from "@/components/common/loading-skeleton";
import { DirectionsBar } from "@/components/directions/directions-bar";
import { DirectionsSteps } from "@/components/directions/directions-steps";
import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { LastUpdated } from "@/components/map/last-updated";
import { LocateButton } from "@/components/map/locate-button";
import { MapLegend } from "@/components/map/map-legend";
import { MapView } from "@/components/map/map-view";
import { ParkingDetailSheet } from "@/components/parking/parking-detail-sheet";
import { ClassTimeChips } from "@/components/recommendation/class-time-chips";
import {
  RecommendationSheet,
  type SheetSnap,
} from "@/components/recommendation/recommendation-sheet";
import { ReportPrompt } from "@/components/report/report-prompt";
import { PARKHUST_CONFIG } from "@/lib/config";
import { DEFAULT_CAMPUS_USER_LOCATION } from "@/lib/services/campus-data";
import { estimateWalkBetween, haversineMeters } from "@/lib/services/routing";
import type {
  BuildingDto,
  Coordinates,
  CrowdForecastDto,
  ParkingSummaryDto,
  RecommendationItemDto,
  RoutePlanDto,
} from "@/types/parking";

type DemoState = "normal" | "loading" | "offline" | "no-location";

// Đổi giá trị này để xem nhanh các màn đặc biệt (2.8): "loading" | "offline" | "no-location"
const DEMO_STATE = "normal" as DemoState;

const STORAGE_KEYS = {
  selectedBuilding: "parkhust:selectedBuilding",
  savedBuildings: "parkhust:savedBuildings",
  lastParkingSession: "parkhust:lastParkingSession",
} as const;

type StoredParkingSession = {
  parkingId: string;
  parkingName: string;
  chosenAt: number;
  handled: boolean;
};

const FALLBACK_FORECAST: CrowdForecastDto = {
  parkingId: "",
  dayLabel: "Hôm nay",
  isPrediction: true,
  currentHour: 7,
  hours: [
    { hour: 6, level: 40 },
    { hour: 7, level: 82 },
    { hour: 8, level: 92 },
    { hour: 9, level: 75 },
    { hour: 10, level: 55 },
    { hour: 11, level: 48 },
    { hour: 12, level: 72 },
    { hour: 13, level: 80 },
  ],
};

/** Lấy 3 khung giờ vào lớp sắp tới và chọn sẵn giờ gần nhất */
function getUpcomingClassTimes(now = new Date()): {
  chips: string[];
  nearest: string;
} {
  const all = [...PARKHUST_CONFIG.classTimes];
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const upcoming = all.filter((hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m >= nowMinutes - 10;
  });

  const ordered = [...upcoming, ...all];
  const chips = Array.from(new Set(ordered)).slice(0, 3);
  return { chips, nearest: chips[0] ?? all[0] };
}

export default function Home() {
  const defaultChips = useMemo(
    () => [...PARKHUST_CONFIG.classTimes].slice(0, 3),
    [],
  );

  const [buildings, setBuildings] = useState<BuildingDto[]>([]);
  const [parkings, setParkings] = useState<ParkingSummaryDto[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("--:--");
  const [lastSuccessTime, setLastSuccessTime] = useState<string>("--:--");

  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>("d8");
  const [savedBuildingIds, setSavedBuildingIds] = useState<string[]>(["d8", "c7"]);
  const [classTimeChips, setClassTimeChips] = useState<string[]>(defaultChips);
  const [classTime, setClassTime] = useState<string>(defaultChips[0]);

  const [recommendations, setRecommendations] = useState<RecommendationItemDto[]>([]);
  const [hiddenFullNames, setHiddenFullNames] = useState<string[]>([]);

  const [buildingPickerOpen, setBuildingPickerOpen] = useState(false);
  const [previewParkingId, setPreviewParkingId] = useState<string | null>(null);
  const [detailParkingId, setDetailParkingId] = useState<string | null>(null);
  const [detailForecast, setDetailForecast] = useState<CrowdForecastDto | null>(null);

  const [directionsParkingId, setDirectionsParkingId] = useState<string | null>(null);
  const [routePlan, setRoutePlan] = useState<RoutePlanDto | null>(null);

  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("collapsed");

  const [userLocation, setUserLocation] = useState<
    (Coordinates & { accuracy: number }) | null
  >(() => (DEMO_STATE === "no-location" ? null : DEFAULT_CAMPUS_USER_LOCATION));
  const [locationErrorVisible, setLocationErrorVisible] = useState(
    DEMO_STATE === "no-location",
  );
  const [isTrackingGps, setIsTrackingGps] = useState(false);
  const [isFollowingCamera, setIsFollowingCamera] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const hasRealGpsFixRef = useRef(false);
  const isManualPinRef = useRef(false);
  const latestUserLocationRef = useRef(userLocation);

  useEffect(() => {
    latestUserLocationRef.current = userLocation;
  }, [userLocation]);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  const [reportTarget, setReportTarget] = useState<{
    parkingId: string;
    parkingName: string;
  } | null>(null);

  const focusNonceRef = useRef(0);
  const [mapFocus, setMapFocus] = useState<
    (Coordinates & { nonce: number; zoom?: number }) | null
  >(null);

  const flyToCoord = useCallback((coord: Coordinates, zoom = 17) => {
    focusNonceRef.current += 1;
    setMapFocus({ ...coord, zoom, nonce: focusNonceRef.current });
  }, []);

  const stopGpsTracking = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTrackingGps(false);
    setIsFollowingCamera(false);
  }, []);

  const startGpsTracking = useCallback(
    (options?: { flyOnFix?: boolean; followCamera?: boolean }) => {
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        setLocationErrorVisible(true);
        return;
      }

      isManualPinRef.current = false;
      const shouldFollow = options?.followCamera ?? true;
      setIsFollowingCamera(shouldFollow);

      if (watchIdRef.current !== null) {
        // Đã đang watchPosition sẵn: chỉ cần đưa camera về lại vị trí hiện tại
        setIsTrackingGps(true);
        if (options?.flyOnFix && latestUserLocationRef.current) {
          flyToCoord(latestUserLocationRef.current, 17);
        }
        return;
      }

      let flewOnce = false;
      setIsTrackingGps(true);

      const id = navigator.geolocation.watchPosition(
        (pos) => {
          const nextLoc = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 20),
          };

          setLocationErrorVisible(false);
          setUserLocation((prev) => {
            if (!prev || !hasRealGpsFixRef.current) {
              hasRealGpsFixRef.current = true;
              return nextLoc;
            }
            const movedMeters = haversineMeters(prev, nextLoc);
            const accuracyImproved = prev.accuracy - nextLoc.accuracy >= 10;
            // Lọc nhiễu đứng yên (< 3m) để bản đồ không rung, di chuyển >= 3m là cập nhật ngay
            if (movedMeters < 3 && !accuracyImproved) {
              return prev;
            }
            return nextLoc;
          });

          if (options?.flyOnFix && !flewOnce) {
            flewOnce = true;
            flyToCoord(nextLoc, 17);
          }
        },
        () => {
          stopGpsTracking();
          setLocationErrorVisible(true);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 2500,
          timeout: 10_000,
        },
      );

      watchIdRef.current = id;
    },
    [flyToCoord, stopGpsTracking],
  );

  // Dọn watchPosition khi đóng trang; tự bật theo dõi nếu trình duyệt đã cấp quyền GPS từ trước
  useEffect(() => {
    if (
      DEMO_STATE !== "no-location" &&
      typeof navigator !== "undefined" &&
      "permissions" in navigator
    ) {
      void navigator.permissions
        .query({ name: "geolocation" })
        .then((result) => {
          if (result.state === "granted" && !isManualPinRef.current) {
            startGpsTracking({ flyOnFix: false, followCamera: false });
          }
        })
        .catch(() => {
          // Một số trình duyệt không hỗ trợ Permissions API cho geolocation
        });
    }

    return () => {
      if (
        watchIdRef.current !== null &&
        typeof navigator !== "undefined" &&
        "geolocation" in navigator
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [startGpsTracking]);

  // Đọc tòa đã lưu + kiểm tra phiên gửi xe trước đó để hiện thẻ Báo cáo 1 chạm khi mở lại web
  const checkPendingReportPrompt = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.lastParkingSession);
      if (!raw) return;
      const session = JSON.parse(raw) as StoredParkingSession;
      if (!session || session.handled || !session.parkingId) return;

      const elapsedMinutes = (Date.now() - session.chosenAt) / 60_000;
      const maxMin = PARKHUST_CONFIG.report.promptMaxMinutes;

      if (elapsedMinutes > maxMin) {
        // Quá 20 phút: hết hạn hỏi báo cáo cho lần gửi xe đó
        window.localStorage.setItem(
          STORAGE_KEYS.lastParkingSession,
          JSON.stringify({ ...session, handled: true }),
        );
        return;
      }

      // Hỗ trợ chuẩn 5–20 phút và cho phép kích hoạt ngay khi mở lại / tải lại trang (>= 1 giây) để tiện test
      if (elapsedMinutes >= 1 / 60) {
        setReportTarget({
          parkingId: session.parkingId,
          parkingName: session.parkingName,
        });
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage
    }
  }, []);

  useEffect(() => {
    const syncLocalPreferences = () => {
      const upcoming = getUpcomingClassTimes(new Date());
      setClassTimeChips(upcoming.chips);
      setClassTime(upcoming.nearest);

      try {
        const savedRaw = window.localStorage.getItem(STORAGE_KEYS.savedBuildings);
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw) as string[];
          if (Array.isArray(parsed)) setSavedBuildingIds(parsed);
        }
        const selectedRaw = window.localStorage.getItem(
          STORAGE_KEYS.selectedBuilding,
        );
        if (selectedRaw !== null) {
          setSelectedBuildingId(selectedRaw || null);
        }
      } catch {
        // Giữ mặc định
      }
      checkPendingReportPrompt();
    };

    const initTimer = window.setTimeout(syncLocalPreferences, 0);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkPendingReportPrompt();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(initTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [checkPendingReportPrompt]);

  // Tải danh sách tòa học
  useEffect(() => {
    let cancelled = false;
    async function loadBuildings() {
      try {
        const res = await fetch("/api/buildings");
        if (!res.ok) return;
        const data = (await res.json()) as { buildings: BuildingDto[] };
        if (!cancelled && data.buildings) {
          setBuildings(data.buildings);
        }
      } catch {
        // Xử lý chung ở luồng tải trạng thái
      }
    }
    void loadBuildings();
    return () => {
      cancelled = true;
    };
  }, []);

  // Tải tình trạng nhà xe + đề xuất theo tòa và giờ vào lớp
  const fetchDashboardData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (selectedBuildingId) params.set("building", selectedBuildingId);
      if (userLocation) {
        params.set("lat", String(userLocation.lat));
        params.set("lng", String(userLocation.lng));
      }

      const parkingsPromise = fetch(`/api/parkings?${params.toString()}`);
      const recPromise = selectedBuildingId
        ? fetch(
            `/api/recommendations?${new URLSearchParams({
              building: selectedBuildingId,
              time: classTime,
              ...(userLocation
                ? {
                    lat: String(userLocation.lat),
                    lng: String(userLocation.lng),
                  }
                : {}),
            }).toString()}`,
          )
        : Promise.resolve(null);

      const [parkingsRes, recRes] = await Promise.all([parkingsPromise, recPromise]);
      if (!parkingsRes.ok) throw new Error("Lỗi tải danh sách nhà xe");

      const parkingsJson = (await parkingsRes.json()) as {
        parkings: ParkingSummaryDto[];
        lastUpdated: string;
      };
      setParkings(parkingsJson.parkings);
      setLastUpdated(parkingsJson.lastUpdated);
      setLastSuccessTime(parkingsJson.lastUpdated);

      if (recRes && recRes.ok) {
        const recJson = (await recRes.json()) as {
          items: RecommendationItemDto[];
          hiddenFullNames: string[];
        };
        setRecommendations(recJson.items);
        setHiddenFullNames(recJson.hiddenFullNames);
      } else if (!selectedBuildingId) {
        setRecommendations([]);
        setHiddenFullNames([]);
      }

      setFetchError(false);
    } catch {
      setFetchError(true);
    } finally {
      setIsInitialLoading(false);
    }
  }, [classTime, selectedBuildingId, userLocation]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void fetchDashboardData();
    }, 0);
    const timer = window.setInterval(() => {
      void fetchDashboardData();
    }, 20_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [fetchDashboardData]);

  // Tải biểu đồ mức đông dự đoán theo Thứ & khung giờ khi mở chi tiết 1 nhà xe
  useEffect(() => {
    if (!detailParkingId) return;
    let cancelled = false;
    async function loadForecast(id: string) {
      try {
        const res = await fetch(`/api/parkings/${id}/forecast`);
        if (!res.ok) return;
        const data = (await res.json()) as { forecast: CrowdForecastDto };
        if (!cancelled) setDetailForecast(data.forecast);
      } catch {
        // Giữ fallback biểu đồ nếu mất mạng tạm thời
      }
    }
    void loadForecast(detailParkingId);
    return () => {
      cancelled = true;
    };
  }, [detailParkingId]);

  // Tải lộ trình chỉ đường khi người dùng bật chế độ chỉ đường
  useEffect(() => {
    if (!directionsParkingId) return;
    let cancelled = false;
    async function loadDirections(parkingId: string) {
      try {
        const qs = new URLSearchParams({
          parking: parkingId,
          time: classTime,
        });
        if (selectedBuildingId) qs.set("building", selectedBuildingId);
        if (userLocation) {
          qs.set("lat", String(userLocation.lat));
          qs.set("lng", String(userLocation.lng));
        }
        const res = await fetch(`/api/directions?${qs.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as { route: RoutePlanDto };
        if (!cancelled) setRoutePlan(data.route);
      } catch {
        // Giữ lộ trình cũ nếu lỗi mạng
      }
    }
    void loadDirections(directionsParkingId);
    return () => {
      cancelled = true;
    };
  }, [classTime, directionsParkingId, selectedBuildingId, userLocation]);

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) ?? null,
    [buildings, selectedBuildingId],
  );

  const detailParking = useMemo(
    () => parkings.find((p) => p.id === detailParkingId) ?? null,
    [detailParkingId, parkings],
  );

  const directionsParking = useMemo(
    () => parkings.find((p) => p.id === directionsParkingId) ?? null,
    [directionsParkingId, parkings],
  );

  const activeForecast =
    detailParkingId && detailForecast?.parkingId === detailParkingId
      ? detailForecast
      : null;

  const activeRoutePlan =
    directionsParkingId && routePlan?.parkingId === directionsParkingId
      ? routePlan
      : null;

  // Chức năng 7: Thời gian đi bộ trực tiếp từ vị trí đang đứng đến tòa học đích trên màn chính
  const directWalkToSelectedBuilding = useMemo(() => {
    if (!userLocation || !selectedBuilding) return null;
    return estimateWalkBetween(userLocation, {
      lat: selectedBuilding.lat,
      lng: selectedBuilding.lng,
    });
  }, [selectedBuilding, userLocation]);

  function openDetail(id: string) {
    const target = parkings.find((p) => p.id === id);
    setPreviewParkingId(null);
    setDetailParkingId(id);
    if (target) {
      flyToCoord({ lat: target.lat, lng: target.lng }, 18);
    }
  }

  function startDirections(id: string) {
    const target = parkings.find((p) => p.id === id);
    setPreviewParkingId(null);
    setDetailParkingId(null);
    setDirectionsParkingId(id);

    // Khi bắt đầu chỉ đường (nếu không đang ghim điểm test thủ công), bật theo dõi di chuyển trực tiếp
    if (!isManualPinRef.current && DEMO_STATE !== "no-location") {
      startGpsTracking({ flyOnFix: false, followCamera: true });
    }

    if (target) {
      try {
        const session: StoredParkingSession = {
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
  }

  function selectBuilding(id: string) {
    setSelectedBuildingId(id);
    setBuildingPickerOpen(false);
    try {
      window.localStorage.setItem(STORAGE_KEYS.selectedBuilding, id);
    } catch {
      // Bỏ qua
    }
    const target = buildings.find((b) => b.id === id);
    if (target) {
      flyToCoord({ lat: target.lat, lng: target.lng }, 17);
    }
  }

  function toggleSaveBuilding(id: string) {
    setSavedBuildingIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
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

  function markReportHandled() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.lastParkingSession);
      if (!raw) return;
      const session = JSON.parse(raw) as StoredParkingSession;
      window.localStorage.setItem(
        STORAGE_KEYS.lastParkingSession,
        JSON.stringify({ ...session, handled: true }),
      );
    } catch {
      // Bỏ qua
    }
  }

  async function answerReport(answer: "fast" | "slow") {
    const target = reportTarget;
    markReportHandled();
    setReportTarget(null);
    toast("Cảm ơn bạn đã báo cáo");

    if (!target) return;
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parkingId: target.parkingId,
          answer,
        }),
      });
      await fetchDashboardData();
    } catch {
      // Đã ghi nhận đóng thẻ ở phía client
    }
  }

  function dismissReport() {
    markReportHandled();
    setReportTarget(null);
  }

  function handleLocateMe() {
    startGpsTracking({ flyOnFix: true, followCamera: true });
  }

  function handleMapBackgroundClick(coord: Coordinates) {
    if (previewParkingId) {
      setPreviewParkingId(null);
      return;
    }
    // Chạm lên bản đồ để đặt điểm test thủ công -> tạm tắt GPS tự đè lên điểm vừa chạm
    stopGpsTracking();
    isManualPinRef.current = true;
    hasRealGpsFixRef.current = false;
    setUserLocation({
      lat: coord.lat,
      lng: coord.lng,
      accuracy: 18,
    });
    setLocationErrorVisible(false);
    toast("Đã đặt vị trí thử nghiệm (bấm nút Định vị để bật lại GPS tự đi theo)");
  }

  // ----- Phần đáy (điện thoại) / panel trái (máy tính) -----
  let bottomPanel;
  if (directionsParking) {
    const fallbackWalk = directionsParking.walkToBuilding;
    bottomPanel = (
      <DirectionsSteps
        rideMinutes={activeRoutePlan?.rideMinutes ?? (userLocation ? 2 : null)}
        walkToParking={
          activeRoutePlan?.walkToParking ?? directionsParking.walkFromUser
        }
        walkToBuilding={activeRoutePlan?.walkToBuilding ?? fallbackWalk}
        directWalkFromUser={
          activeRoutePlan?.directWalkFromUser ??
          (directWalkToSelectedBuilding
            ? {
                minutes: directWalkToSelectedBuilding.minutes,
                meters: directWalkToSelectedBuilding.meters,
              }
            : null)
        }
        buildingName={selectedBuilding?.name ?? null}
        arriveBefore={activeRoutePlan?.arriveBefore ?? classTime}
        onFinish={() => setDirectionsParkingId(null)}
      />
    );
  } else if (detailParking) {
    bottomPanel = (
      <ParkingDetailSheet
        parking={{
          name: detailParking.name,
          status: detailParking.status,
          free: detailParking.free,
          total: detailParking.total,
          isPrediction: detailParking.isPrediction,
          gates: detailParking.gates,
          price: detailParking.price,
          hours: detailParking.hours,
          vehicles: detailParking.vehicles,
          walk: detailParking.walkToBuilding,
          walkFromUser: detailParking.walkFromUser,
        }}
        updatedLabel={detailParking.updatedLabel}
        buildingName={selectedBuilding?.name ?? null}
        forecast={
          activeForecast ?? {
            ...FALLBACK_FORECAST,
            parkingId: detailParking.id,
            isPrediction: detailParking.isPrediction,
          }
        }
        onClose={() => setDetailParkingId(null)}
        onDirections={() => startDirections(detailParking.id)}
      />
    );
  } else {
    let sheetOverride;
    if (DEMO_STATE === "loading" || (isInitialLoading && parkings.length === 0)) {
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
        onSnapChange={setSheetSnap}
        buildingName={selectedBuilding?.name ?? null}
        classTime={classTime}
        items={recommendations}
        hiddenFullNames={hiddenFullNames}
        onCardClick={openDetail}
        onDirections={startDirections}
      >
        {sheetOverride}
      </RecommendationSheet>
    );
  }

  const showOfflineError = DEMO_STATE === "offline" || fetchError;
  const barWalkMinutes = activeRoutePlan
    ? (activeRoutePlan.walkToParking?.minutes ?? 0) +
      activeRoutePlan.walkToBuilding.minutes
    : directionsParking?.walkToBuilding.minutes ?? 1;
  const barTotalMeters =
    activeRoutePlan?.totalMeters ??
    directionsParking?.walkToBuilding.meters ??
    100;

  return (
    <div className="h-dvh w-full overflow-hidden bg-slate-950 sm:flex sm:items-center sm:justify-center sm:bg-linear-to-br sm:from-slate-950 sm:via-slate-900 sm:to-slate-800 sm:p-4">
      {/* Khung màn hình điện thoại (~412×868) khi mở trên máy tính; full màn hình trên điện thoại thật */}
      <main className="relative h-full w-full overflow-hidden bg-background sm:h-[min(868px,calc(100dvh-2rem))] sm:w-[412px] sm:rounded-[2.6rem] sm:border-[9px] sm:border-slate-950 sm:shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:ring-1 sm:ring-white/15">
        {/* ----- Bản đồ OpenStreetMap (nền toàn màn hình điện thoại) ----- */}
        <div className="absolute inset-0">
          <MapView
            center={PARKHUST_CONFIG.campusCenter}
            zoom={PARKHUST_CONFIG.defaultZoom}
            parkings={parkings}
            buildings={buildings}
            selectedBuildingId={selectedBuildingId}
            selectedBuildingName={selectedBuilding?.name ?? null}
            selectedParkingId={
              directionsParkingId ?? detailParkingId ?? previewParkingId
            }
            previewParkingId={previewParkingId}
            userLocation={userLocation}
            followLocation={
              isTrackingGps && isFollowingCamera && userLocation
                ? { lat: userLocation.lat, lng: userLocation.lng }
                : null
            }
            focusPoint={mapFocus}
            routeFitKey={
              directionsParkingId
                ? `${directionsParkingId}:${selectedBuildingId ?? "none"}`
                : null
            }
            routePaths={
              activeRoutePlan
                ? {
                    toParkingPath: activeRoutePlan.toParkingPath,
                    toBuildingPath: activeRoutePlan.toBuildingPath,
                    fullPath: activeRoutePlan.fullPath,
                  }
                : null
            }
            onParkingClick={(id) => {
              setDetailParkingId(null);
              setPreviewParkingId(id);
            }}
            onClosePreview={() => setPreviewParkingId(null)}
            onViewParkingDetail={openDetail}
            onBuildingClick={selectBuilding}
            onMapBackgroundClick={handleMapBackgroundClick}
            onUserDragMap={() => {
              if (isFollowingCamera) setIsFollowingCamera(false);
            }}
          />
        </div>

        {/* ----- Các lớp nổi giao diện điện thoại ----- */}
        <aside className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between">
          {/* Cụm thanh trên cùng: TopBar, chip giờ vào lớp, thời gian đi bộ, báo cáo 1 chạm */}
          <div className="pointer-events-auto flex flex-col gap-2 p-3 pt-3.5">
            {directionsParking ? (
              <DirectionsBar
                from={
                  activeRoutePlan?.fromLabel ??
                  (userLocation ? "Vị trí của tôi" : directionsParking.name)
                }
                parkingName={directionsParking.name}
                buildingName={selectedBuilding?.name ?? null}
                totalMinutes={Math.max(1, barWalkMinutes)}
                meters={barTotalMeters}
                onBack={() => setDirectionsParkingId(null)}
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
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="w-fit rounded-full bg-background/95 px-2.5 py-1 shadow-sm ring-1 ring-black/5">
                    <ClassTimeChips
                      times={classTimeChips}
                      value={classTime}
                      onChange={setClassTime}
                    />
                  </div>
                  {directWalkToSelectedBuilding && selectedBuilding && (
                    <div className="w-fit rounded-full bg-background/95 px-2.5 py-1 text-xs shadow-sm ring-1 ring-black/5">
                      <WalkTimeLabel
                        label={`Đến ${selectedBuilding.name}:`}
                        minutes={directWalkToSelectedBuilding.minutes}
                        meters={directWalkToSelectedBuilding.meters}
                      />
                    </div>
                  )}
                </div>
                {reportTarget && (
                  <ReportPrompt
                    parkingName={reportTarget.parkingName}
                    onAnswer={(ans) => void answerReport(ans)}
                    onDismiss={dismissReport}
                  />
                )}
              </>
            )}

            {showOfflineError && (
              <ErrorState
                title="Không cập nhật được dữ liệu."
                description={`Đang hiện dữ liệu lúc ${lastSuccessTime}.`}
                onRetry={() => void fetchDashboardData()}
              />
            )}
            {locationErrorVisible && (
              <ErrorState
                title="Không lấy được vị trí GPS."
                description="Bật quyền định vị trình duyệt hoặc chạm trực tiếp lên bản đồ để chọn vị trí đang đứng."
                onRetry={handleLocateMe}
                onSkip={() => {
                  setUserLocation(DEFAULT_CAMPUS_USER_LOCATION);
                  setLocationErrorVisible(false);
                }}
              />
            )}
          </div>

          {/* Cụm đáy màn hình điện thoại: Chú thích + Giờ cập nhật + Nút định vị + Bottom Sheet */}
          <div className="flex min-h-0 flex-col justify-end">
            <div className="pointer-events-none flex items-end justify-between gap-2 px-3 pb-2.5">
              <div className="pointer-events-auto flex items-center gap-2">
                <MapLegend />
                <LastUpdated time={lastUpdated} />
              </div>
              <div className="pointer-events-auto">
                <LocateButton
                  tracking={isTrackingGps}
                  following={isFollowingCamera}
                  onClick={handleLocateMe}
                />
              </div>
            </div>

            <div className="pointer-events-auto">{bottomPanel}</div>
          </div>
        </aside>

        <BuildingPicker
          open={buildingPickerOpen}
          onOpenChange={setBuildingPickerOpen}
          buildings={buildings}
          savedIds={savedBuildingIds}
          onSelect={selectBuilding}
          onToggleSave={toggleSaveBuilding}
        />
      </main>
    </div>
  );
}
