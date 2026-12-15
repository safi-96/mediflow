import { Badge } from "@/components/ui/badge";
import { APPT_STATUS_LABELS, APPT_STATUS_STYLES } from "@/lib/appointments/format";
import { cn } from "@/lib/utils";
import type { AppointmentStatus } from "@/types";

export function AppointmentStatusBadge({
  status,
  className,
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  const s = APPT_STATUS_STYLES[status];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", s.pill, className)}>
      <span
        className={cn(
          "size-1.5 rounded-full",
          s.dot,
          status === "checked_in" && "animate-pulse-dot",
        )}
        aria-hidden
      />
      {APPT_STATUS_LABELS[status]}
    </Badge>
  );
}
