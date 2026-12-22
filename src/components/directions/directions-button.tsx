// Chức năng 6 – Chỉ đường: nút tròn nền nhạt hình mũi tên dẫn đường (kiểu Google Maps), dùng ở phần đề xuất.

import { NavigationIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

type DirectionsButtonProps = {
  parkingName: string;
  onClick: () => void;
};

export function DirectionsButton({ parkingName, onClick }: DirectionsButtonProps) {
  return (
    <Button
      size="icon-lg"
      aria-label={`Chỉ đường đến ${parkingName}`}
      title="Chỉ đường"
      // Báo cho RecommendationSheet biết đây là nút, không phải chỗ để kéo sheet
      data-no-drag="true"
      className="ml-auto shrink-0 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Lệch nhẹ để mũi tên trông cân giữa vòng tròn */}
      <NavigationIcon className="size-4.5 -translate-x-px translate-y-px" />
    </Button>
  );
}
