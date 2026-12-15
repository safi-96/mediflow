import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NoteStatus } from "@/types";

const STEPS: Array<{ status: NoteStatus; label: string }> = [
  { status: "ai_draft", label: "AI draft" },
  { status: "provider_edited", label: "Provider edited" },
  { status: "approved", label: "Approved" },
];

/** ai_draft → provider_edited → approved, at a glance. */
export function NoteStepper({ status }: { status: NoteStatus }) {
  const at = STEPS.findIndex((s) => s.status === status);
  return (
    <ol className="flex items-center gap-1.5 text-xs" aria-label="Note progress">
      {STEPS.map((s, i) => {
        const done = i < at || status === "approved";
        const current = i === at && status !== "approved";
        return (
          <li
            key={s.status}
            className="flex items-center gap-1.5"
            aria-current={current || undefined}
          >
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-full border text-[0.65rem] font-semibold",
                done && "border-transparent bg-emerald-500 text-white",
                current && "border-primary bg-primary/10 text-primary",
                !done && !current && "border-border text-muted-foreground",
              )}
            >
              {done ? <Check className="size-3" aria-hidden /> : i + 1}
            </span>
            <span
              className={cn(
                "hidden sm:inline",
                current ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {s.label}
            </span>
            {i < STEPS.length - 1 && <span className="h-px w-4 bg-border sm:w-6" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
