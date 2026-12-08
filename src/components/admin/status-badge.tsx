import { Badge } from "@/components/ui/badge";
import type { AdminListingStatus } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

const VARIANTS: Record<
  AdminListingStatus,
  "default" | "secondary" | "outline"
> = {
  draft: "outline",
  published: "default",
  archived: "secondary",
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: AdminListingStatus;
  label: string;
  className?: string;
}) {
  return (
    <Badge
      variant={VARIANTS[status]}
      className={cn(
        status === "published" && "bg-success text-brand",
        status === "draft" && "border-dashed",
        className,
      )}
    >
      {label}
    </Badge>
  );
}
