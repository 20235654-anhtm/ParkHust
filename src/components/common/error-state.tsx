// Dùng chung – ErrorState: lỗi (không lấy được vị trí, mất kết nối), màn 2.8.

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ErrorStateProps = {
  title: string;
  description: string;
  onRetry: () => void;
  /** Có thì hiện thêm nút "Bỏ qua" */
  onSkip?: () => void;
};

export function ErrorState({ title, description, onRetry, onSkip }: ErrorStateProps) {
  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="flex flex-col gap-2">
        <div className="font-medium">{title}</div>
        <p className="text-muted-foreground">{description}</p>
        <div className="mt-1 flex gap-2">
          <Button variant="outline" onClick={onRetry}>
            Thử lại
          </Button>
          {onSkip && (
            <Button variant="ghost" onClick={onSkip}>
              Bỏ qua
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
