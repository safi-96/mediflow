import { cn } from "@/lib/utils";

/** Persistent reminder that nothing here is real patient data. `tone="dark"` for dark backgrounds. */
export function DemoBadge({
  className,
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <span
      role="status"
      className={cn(
        "inline-flex h-7 items-center gap-2 rounded-full border px-3 text-xs font-medium whitespace-nowrap backdrop-blur",
        tone === "light"
          ? "border-amber-300/70 bg-amber-50/80 text-amber-900"
          : "border-amber-300/30 bg-amber-300/10 text-amber-100",
        className,
      )}
    >
      <span className="relative flex size-2">
        <span className="animate-pulse-dot absolute inset-0 rounded-full bg-amber-400" />
        <span className="relative size-2 rounded-full bg-amber-500" />
      </span>
      Demo – synthetic data only
    </span>
  );
}
