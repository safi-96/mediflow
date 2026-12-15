import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

/** Persistent reminder that nothing here is real patient data. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      role="status"
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 text-xs font-medium whitespace-nowrap text-amber-900",
        className,
      )}
    >
      <FlaskConical className="size-3.5" aria-hidden />
      Demo – synthetic data only
    </span>
  );
}
