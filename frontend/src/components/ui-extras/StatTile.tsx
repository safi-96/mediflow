import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountUp } from "./CountUp";
import { IconTile, type IconTone } from "./IconTile";
import { Spotlight } from "./Spotlight";

/** Headline number with an icon, a label and an optional hint. Numbers count up when they appear. */
export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = "teal",
  loading,
  className,
  index = 0,
}: {
  label: string;
  value?: number;
  hint?: string;
  icon: LucideIcon;
  tone?: IconTone;
  loading?: boolean;
  className?: string;
  /** Position in a row; staggers the entrance animation. */
  index?: number;
}) {
  return (
    <Spotlight
      className={cn(
        "group/tile animate-fade-up lift gradient-border rounded-2xl bg-card/85 p-5 backdrop-blur-xl soft-shadow",
        className,
      )}
      style={{ "--i": index } as React.CSSProperties}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-1.5 font-heading text-3xl font-semibold tracking-tight">
            {loading || value === undefined ? (
              <span className="inline-block h-9 w-16 animate-pulse rounded-lg bg-muted align-middle" />
            ) : (
              <CountUp value={value} />
            )}
          </p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <IconTile icon={icon} tone={tone} />
      </div>
    </Spotlight>
  );
}
