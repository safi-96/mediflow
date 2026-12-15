import { Badge } from "@/components/ui/badge";
import { PATIENT_STATUS_LABELS } from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import type { PatientStatus } from "@/types";

const STYLES: Record<PatientStatus, { pill: string; dot: string }> = {
  active: { pill: "border-emerald-200 bg-emerald-50 text-emerald-800", dot: "bg-emerald-500" },
  inactive: { pill: "border-amber-200 bg-amber-50 text-amber-900", dot: "bg-amber-500" },
  archived: { pill: "border-slate-300 bg-slate-100 text-slate-700", dot: "bg-slate-500" },
};

export function PatientStatusBadge({
  status,
  className,
}: {
  status: PatientStatus;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", STYLES[status].pill, className)}>
      <span className={cn("size-1.5 rounded-full", STYLES[status].dot)} aria-hidden />
      {PATIENT_STATUS_LABELS[status]}
    </Badge>
  );
}
