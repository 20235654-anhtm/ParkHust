"use client";

// Màn chính (2.1): bản đồ làm nền + các lớp nổi (TopBar, chip giờ, popup, sheet…).
// Đây là nơi DUY NHẤT đọc mock-data và giữ trạng thái mở/đóng bằng useState.
// Bố cục: điện thoại thì các lớp nổi phủ lên bản đồ; ≥1024px (lg) thì panel trái cố định.

import { useState } from "react";
import { toast } from "sonner";

import { BuildingPicker } from "@/components/building/building-picker";
import { TopBar } from "@/components/building/top-bar";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingSkeleton } from "@/components/common/loading-skeleton";
import { DirectionsBar } from "@/components/directions/directions-bar";
import { DirectionsSteps } from "@/components/directions/directions-steps";
import { RouteLayer } from "@/components/directions/route-layer";
import { LastUpdated } from "@/components/map/last-updated";
import { LocateButton } from "@/components/map/locate-button";
import { MapLegend } from "@/components/map/map-legend";
import { MapView } from "@/components/map/map-view";
import { ParkingDetailSheet } from "@/components/parking/parking-detail-sheet";
import { ParkingPreview } from "@/components/parking/parking-preview";
import { ClassTimeChips } from "@/components/recommendation/class-time-chips";
import { RecommendationSheet } from "@/components/recommendation/recommendation-sheet";
import { ReportPrompt } from "@/components/report/report-prompt";
import {
  buildings,
  classTimes,
  crowdForecast,
  directionsSummary,
  hiddenFullParkingIds,
  lastChosenParkingId,
  lastUpdated,
  offlineDataTime,
  parkingLots,
  predictionLabel,
  recommendations,
  userLocation as mockUserLocation,
} from "@/lib/mock-data";

type SheetSnap = "collapsed" | "half" | "full";
type DemoState = "normal" | "loading" | "offline" | "no-location";

// TODO: thay bằng trạng thái thật. Đổi giá trị này để xem các màn đặc biệt (2.8).
const DEMO_STATE = "normal" as DemoState;

const NEXT_SNAP: Record<SheetSnap, SheetSnap> = {
  collapsed: "half",
  half: "full",
  full: "collapsed",
};

function findParking(id: string | null) {
  return parkingLots.find((p) => p.id === id);
}

export default function Home() {
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>("d8");
  const [savedBuildingIds, setSavedBuildingIds] = useState<string[]>(
    buildings.filter((b) => b.saved).map((b) => b.id),
  );
  // TODO: tự chọn giờ vào lớp gần nhất
  const [classTime, setClassTime] = useState(classTimes[0]);
  const [buildingPickerOpen, setBuildingPickerOpen] = useState(false);
  const [previewParkingId, setPreviewParkingId] = useState<string | null>(null);
  const [detailParkingId, setDetailParkingId] = useState<string | null>(null);
  const [directionsParkingId, setDirectionsParkingId] = useState<string | null>(null);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("collapsed");
  // TODO: chỉ hiện khi người dùng mở lại web 5–20 phút sau khi đã chọn nhà xe
  const [reportVisible, setReportVisible] = useState(true);
  const [locationErrorVisible, setLocationErrorVisible] = useState(true);

  const selectedBuilding = buildings.find((b) => b.id === selectedBuildingId) ?? null;
  const previewParking = findParking(previewParkingId);
  const detailParking = findParking(detailParkingId);
  const directionsParking = findParking(directionsParkingId);
  const reportParking = findParking(lastChosenParkingId);
  const userLocation = DEMO_STATE === "no-location" ? null : mockUserLocation;

  const recommendationItems = recommendations.flatMap((r, index) => {
    const p = findParking(r.parkingId);
    if (!p) return [];
    return [
      {
        parkingId: p.id,
        kind: r.kind,
        isPrimary: index === 0,
        name: p.name,
        status: p.status,
        isPrediction: p.isPrediction,
        walkMinutes: p.walk.minutes,
        free: p.free,
        total: p.total,
        gateSummary: p.gateSummary,
        arriveBefore: r.arriveBefore,
      },
    ];
  });
  const hiddenFullNames = hiddenFullParkingIds.map((id) => findParking(id)?.name ?? id);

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
  }

  function selectBuilding(id: string) {
    // TODO: cập nhật đề xuất theo tòa mới
    setSelectedBuildingId(id);
    setBuildingPickerOpen(false);
  }

  function toggleSaveBuilding(id: string) {
    // TODO: lưu tòa bền vững (localStorage / tài khoản)
    setSavedBuildingIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );
  }

  function answerReport(answer: "fast" | "slow") {
    // TODO: gửi báo cáo `answer` lên backend
    void answer;
    setReportVisible(false);
    toast("Cảm ơn bạn đã báo cáo");
  }

  // ----- Phần đáy (điện thoại) / panel trái (máy tính) -----
  let bottomPanel;
  if (directionsParking) {
    bottomPanel = (
      <DirectionsSteps
        rideMinutes={userLocation ? directionsSummary.rideMinutes : null}
        walkMinutes={directionsSummary.walkMinutes}
        buildingName={selectedBuilding?.name ?? null}
        arriveBefore={directionsSummary.arriveBefore}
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
          parkings={parkingLots}
          buildings={buildings}
          selectedBuildingId={selectedBuildingId}
          selectedParkingId={directionsParkingId ?? detailParkingId ?? previewParkingId}
          userLocation={userLocation}
          onParkingClick={(id) => {
            setDetailParkingId(null);
            setPreviewParkingId(id);
          }}
          onBackgroundClick={() => setPreviewParkingId(null)}
          routeLayer={routePoints && <RouteLayer points={routePoints} />}
        >
          {previewParking && (
            <ParkingPreview
              name={previewParking.name}
              status={previewParking.status}
              free={previewParking.free}
              total={previewParking.total}
              gateSummary={previewParking.gateSummary}
              isPrediction={previewParking.isPrediction}
              buildingName={selectedBuilding?.name ?? null}
              walkMinutes={previewParking.walk.minutes}
              top={previewParking.top}
              left={previewParking.left}
              onViewDetail={() => openDetail(previewParking.id)}
            />
          )}
        </MapView>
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
                isSaved={selectedBuildingId !== null && savedBuildingIds.includes(selectedBuildingId)}
                onOpenPicker={() => setBuildingPickerOpen(true)}
              />
              <div className="w-fit rounded-xl bg-background/90 px-2 py-1 shadow-sm lg:bg-transparent lg:p-0 lg:shadow-none">
                <ClassTimeChips times={classTimes} value={classTime} onChange={setClassTime} />
              </div>
              {reportVisible && reportParking && (
                <ReportPrompt
                  parkingName={reportParking.name}
                  onAnswer={answerReport}
                  onDismiss={() => setReportVisible(false)}
                />
              )}
            </>
          )}

          {DEMO_STATE === "offline" && (
            <ErrorState
              title="Không cập nhật được dữ liệu."
              description={`Đang hiện dữ liệu lúc ${offlineDataTime}.`}
              onRetry={() => {
                // TODO: tải lại dữ liệu
              }}
            />
          )}
          {DEMO_STATE === "no-location" && locationErrorVisible && (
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
        buildings={buildings}
        savedIds={savedBuildingIds}
        onSelect={selectBuilding}
        onToggleSave={toggleSaveBuilding}
      />
    </main>
  );
}
