import { confidenceLevel } from "@/lib/ai/summary";
import { cn } from "@/lib/utils";

const STYLE = {
  high: { label: "High", bar: "bg-emerald-500", text: "text-emerald-700" },
  medium: { label: "Medium", bar: "bg-amber-500", text: "text-amber-700" },
  low: { label: "Low", bar: "bg-rose-500", text: "text-rose-700" },
} as const;

/** Three-segment confidence indicator with a word and a percentage, so it never relies on colour alone. */
export function ConfidenceMeter({ value, className }: { value: number; className?: string }) {
  const level = confidenceLevel(value);
  const s = STYLE[level];
  const filled = level === "high" ? 3 : level === "medium" ? 2 : 1;
  const pct = Math.round(value * 100);
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 text-xs font-medium", s.text, className)}
      title={`${s.label} confidence (${pct}%)`}
      data-testid="confidence"
      data-level={level}
    >
      <span className="flex gap-0.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn("h-3 w-1 rounded-full", i < filled ? s.bar : "bg-slate-200")}
            style={{ height: `${8 + i * 3}px` }}
          />
        ))}
      </span>
      <span className="tabular-nums">
        {s.label} · {pct}%
      </span>
      <span className="sr-only">confidence</span>
    </span>
  );
}
