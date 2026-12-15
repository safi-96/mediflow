import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Horizontal wizard progress: numbered dots joined by a gradient line that fills as you advance. */
export function Stepper({
  steps,
  current,
  className,
}: {
  steps: ReadonlyArray<{ key: string; label: string }>;
  current: number;
  className?: string;
}) {
  return (
    <nav aria-label="Progress" className={className}>
      <ol className="flex items-center">
        {steps.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li
              key={s.key}
              aria-current={active ? "step" : undefined}
              className={cn("flex items-center", i < steps.length - 1 && "flex-1")}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    "transition-all duration-500",
                    done &&
                      "border-transparent bg-brand text-white shadow-[0_6px_16px_-6px_oklch(0.45_0.14_240/0.8)]",
                    active &&
                      "border-primary bg-white text-primary shadow-[0_0_0_4px_oklch(0.64_0.13_200/0.2)]",
                    !done && !active && "bg-white/60 text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span
                  className={cn(
                    "text-sm font-medium",
                    !active && !done && "text-muted-foreground",
                    !active && "hidden sm:inline",
                  )}
                >
                  {s.label}
                  <span className="sr-only">
                    {done ? " (done)" : active ? " (current step)" : ""}
                  </span>
                </span>
              </span>
              {i < steps.length - 1 && (
                <span
                  aria-hidden
                  className="mx-3 h-0.5 flex-1 overflow-hidden rounded-full bg-border"
                >
                  <span
                    className="block h-full rounded-full bg-gradient-to-r from-[oklch(0.7_0.14_192)] to-[oklch(0.55_0.17_265)] transition-[width] duration-700 ease-out"
                    style={{ width: done ? "100%" : "0%" }}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
