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
import {
  parseDemoScreenState,
  type DemoScreenState,
} from "@/lib/demo-state";
import {
  classTimes as defaultClassTimes,
  crowdForecast,
  directionsSummary,
  lastChosenParkingId,
  lastUpdated,
  offlineDataTime,
  parkingLots,
  predictionLabel,
  userLocation as mockUserLocation,
} from "@/lib/mock-data";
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
  getUpcomingClassTimes,
} from "@/lib/services/recommendation";
import type {
  BuildingDto,
  RecommendationItemDto,
  RecommendationsResponseDto,
} from "@/types/recommendation";

const STORAGE_KEYS = {
  savedBuildings: "parkhust:savedBuildings",
  selectedBuilding: "parkhust:selectedBuilding",
} as const;

const NEXT_SNAP: Record<SheetSnap, SheetSnap> = {
  collapsed: "half",
  half: "full",
  full: "collapsed",
};

export default function Home() {
  const [buildingsList, setBuildingsList] = useState<BuildingDto[]>(HUST_BUILDINGS);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>("d8");
  const [savedBuildingIds, setSavedBuildingIds] = useState<string[]>(() =>
    HUST_BUILDINGS.filter((b) => b.saved).map((b) => b.id),
  );
  const [availableClassTimes, setAvailableClassTimes] =
    useState<string[]>(defaultClassTimes);
  const [classTime, setClassTime] = useState(defaultClassTimes[0]);

  const [fetchedRecommendation, setFetchedRecommendation] =
    useState<RecommendationsResponseDto | null>(null);
  const [recommendationError, setRecommendationError] = useState(false);

  const [demoState, setDemoState] = useState<DemoScreenState>("normal");
  const [forcePrediction, setForcePrediction] = useState(false);
  const lastBuildingIdRef = useRef<string>("d8");

  const [buildingPickerOpen, setBuildingPickerOpen] = useState(false);
  const [previewParkingId, setPreviewParkingId] = useState<string | null>(null);
  const [detailParkingId, setDetailParkingId] = useState<string | null>(null);
  const [directionsParkingId, setDirectionsParkingId] = useState<string | null>(null);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("collapsed");
  const [pendingReportParkingId, setPendingReportParkingId] = useState<string | null>(null);
  const [locationErrorVisible, setLocationErrorVisible] = useState(true);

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
          if (rawSelected) lastBuildingIdRef.current = rawSelected;
          setSelectedBuildingId(rawSelected || null);
        }
      } catch {
        // Giữ giá trị mặc định nếu trình duyệt chặn localStorage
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

  // Chức năng 3: gọi API GET /api/recommendations khi đổi tòa học hoặc giờ vào lớp
  const loadRecommendations = useCallback(
    async (buildingId: string, targetTime: string) => {
      try {
        const qs = new URLSearchParams({
          building: buildingId,
          time: targetTime,
        });
        const res = await fetch(`/api/recommendations?${qs.toString()}`);
        if (!res.ok) throw new Error("Không tải được đề xuất");
        const data = (await res.json()) as RecommendationsResponseDto;
        setFetchedRecommendation(data);
        setRecommendationError(false);
      } catch {
        setRecommendationError(true);
      }
    },
    [],
  );

  useEffect(() => {
    if (!selectedBuildingId) return;
    const timer = window.setTimeout(() => {
      void loadRecommendations(selectedBuildingId, classTime);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [classTime, loadRecommendations, selectedBuildingId]);

  const selectedBuilding =
    buildingsList.find((b) => b.id === selectedBuildingId) ?? null;

  // Kết quả đề xuất hiển thị: ưu tiên phản hồi mới nhất từ API, fallback tức thì từ service để không trễ khung hình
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
    });
  }, [classTime, fetchedRecommendation, selectedBuildingId]);

  const displayedParkingLots = useMemo(
    () =>
      forcePrediction
        ? parkingLots.map((lot) => ({ ...lot, isPrediction: true }))
        : parkingLots,
    [forcePrediction],
  );

  const recommendationItems: RecommendationItemDto[] = useMemo(() => {
    const base = activeRecommendation?.items ?? [];
    return forcePrediction
      ? base.map((item) => ({ ...item, isPrediction: true }))
      : base;
  }, [activeRecommendation, forcePrediction]);
  const hiddenFullNames: string[] = activeRecommendation?.hiddenFullNames ?? [];

  function findParking(id: string | null) {
    return displayedParkingLots.find((p) => p.id === id);
  }

  // Đồng bộ thời gian đi bộ từ nhà xe tới tòa đang chọn cho popup & chi tiết
  function withWalkToSelectedBuilding(parking: (typeof parkingLots)[number] | undefined) {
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
  const userLocation = demoState === "no-location" ? null : mockUserLocation;

  // TODO: đường đi thật. Tạm nối thẳng: vị trí người dùng → nhà xe → tòa.
  const routePoints = directionsParking
    ? [
        ...(userLocation ? [userLocation] : []),
        directionsParking,
        ...(selectedBuilding ? [selectedBuilding] : []),
      ]
    : null;

  function openDetail(id: string) {
    // TODO: bản đồ "bay" tới nhà xe được chọn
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
    lastBuildingIdRef.current = id;
    setSelectedBuildingId(id);
    if (demoState === "no-building") {
      setDemoState("normal");
    }
    setBuildingPickerOpen(false);
    try {
      window.localStorage.setItem(STORAGE_KEYS.selectedBuilding, id);
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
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
      recommendationItems[0]?.parkingId ??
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
    }).catch(() => {
      // Giữ trải nghiệm mượt nếu đang ngoại tuyến hoặc ở chế độ demo
    });
  }

  function dismissReport() {
    markPendingReportStatus("dismissed");
    setPendingReportParkingId(null);
  }

  // ----- Phần đáy (điện thoại) / panel trái (máy tính) -----
  let bottomPanel;
  if (directionsParking) {
    bottomPanel = (
      <DirectionsSteps
        rideMinutes={userLocation ? directionsSummary.rideMinutes : null}
        walkMinutes={directionsParking.walk.minutes}
        buildingName={selectedBuilding?.name ?? null}
        arriveBefore={
          recommendationItems.find((item) => item.parkingId === directionsParking.id)
            ?.arriveBefore ?? directionsSummary.arriveBefore
        }
        onFinish={() => setDirectionsParkingId(null)}
      />
    );
  } else if (detailParking) {
    bottomPanel = (
      <ParkingDetailSheet
        parking={detailParking}
        updatedLabel={
          detailParking.isPrediction ? predictionLabel : `Cập nhật ${lastUpdated}`
        }
        buildingName={selectedBuilding?.name ?? null}
        forecast={crowdForecast}
        onClose={() => setDetailParkingId(null)}
        onDirections={() => startDirections(detailParking.id)}
      />
    );
  } else {
    let sheetOverride;
    if (demoState === "loading") {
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
          parkings={displayedParkingLots}
          buildings={buildingsList}
          selectedBuildingId={selectedBuildingId}
          selectedParkingId={directionsParkingId ?? detailParkingId ?? previewParkingId}
          userLocation={userLocation}
          onParkingClick={(id) => {
            setDetailParkingId(null);
            setPreviewParkingId(id);
          }}
          onBackgroundClick={() => setPreviewParkingId(null)}
          routePoints={routePoints}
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
              from={userLocation ? directionsSummary.from : directionsParking.name}
              parkingName={directionsParking.name}
              buildingName={selectedBuilding?.name ?? null}
              totalMinutes={directionsSummary.totalMinutes}
              meters={directionsSummary.meters}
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
              <div className="w-fit rounded-xl bg-background/90 px-2 py-1 shadow-sm lg:bg-transparent lg:p-0 lg:shadow-none">
                <ClassTimeChips
                  times={availableClassTimes}
                  value={classTime}
                  onChange={setClassTime}
                />
              </div>
              {reportParking && (
                <ReportPrompt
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
                if (selectedBuildingId) {
                  void loadRecommendations(selectedBuildingId, classTime);
                }
              }}
            />
          )}
          {demoState === "no-location" && locationErrorVisible && (
            <ErrorState
              title="Không lấy được vị trí."
              description="Bật định vị hoặc chọn điểm xuất phát trên bản đồ."
              onRetry={() => {
                // TODO: xin lại quyền định vị
              }}
              onSkip={() => setLocationErrorVisible(false)}
            />
          )}
        </div>

        {/* Điện thoại: dính đáy màn hình, sheet nấc cao sẽ phủ lên phần trên */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col lg:static lg:min-h-0 lg:flex-1">
          {/* Nút trên bản đồ: nằm ngay trên sheet (điện thoại), góc dưới bản đồ (máy tính) */}
          <div className="pointer-events-none flex items-end justify-between gap-2 px-3 pb-3 lg:absolute lg:right-4 lg:bottom-4 lg:left-100 lg:p-0">
            <div className="pointer-events-auto flex items-center gap-2">
              <MapLegend />
              <LastUpdated time={lastUpdated} />
            </div>
            <div className="pointer-events-auto">
              <LocateButton
                onClick={() => {
                  // TODO: đưa bản đồ về vị trí hiện tại
                }}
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
        onSelect={selectBuilding}
        onClearSelection={clearSelectedBuilding}
        onToggleSave={toggleSaveBuilding}
      />
    </main>
  );
}
