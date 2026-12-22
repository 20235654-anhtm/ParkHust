// Dùng chung – EmptyState: trạng thái chưa có dữ liệu để hiện (vd. chưa chọn tòa), màn 2.8.

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type EmptyStateProps = {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
};

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-2.5">
        <div className="text-lg font-bold">{title}</div>
        <p className="text-base text-muted-foreground">{description}</p>
        <Button size="lg" className="mt-1 text-base font-semibold" onClick={onAction}>
          {actionLabel}
        </Button>
      </CardContent>
    </Card>
  );
}
