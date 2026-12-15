import { CircleDashed, ClipboardCheck, PencilLine, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { IntakeStatus } from "@/types";

const STYLES: Record<IntakeStatus | "none", { label: string; pill: string; icon: LucideIcon }> = {
  submitted: {
    label: "Intake submitted",
    pill: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: ClipboardCheck,
  },
  draft: {
    label: "Intake in progress",
    pill: "border-amber-200 bg-amber-50 text-amber-900",
    icon: PencilLine,
  },
  none: {
    label: "Intake not started",
    pill: "border-slate-300 bg-slate-100 text-slate-700",
    icon: CircleDashed,
  },
};

export function IntakeStatusChip({
  status,
  className,
}: {
  status: IntakeStatus | undefined;
  className?: string;
}) {
  const s = STYLES[status ?? "none"];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", s.pill, className)}>
      <s.icon className="size-3" aria-hidden />
      {s.label}
    </Badge>
  );
}
