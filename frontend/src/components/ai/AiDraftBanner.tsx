import { Bot, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** The warning that must sit on top of anything the AI wrote. */
export function AiDraftBanner({
  className,
  children,
  compact,
}: {
  className?: string;
  children?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      role="note"
      data-testid="ai-draft-banner"
      className={cn(
        "relative flex items-start gap-3 overflow-hidden rounded-2xl border border-amber-300/70 bg-gradient-to-r from-amber-50 via-amber-50/80 to-orange-50/60 p-3.5 text-amber-950 shadow-[0_10px_30px_-18px_oklch(0.7_0.15_70/0.7)] sm:items-center sm:p-4",
        className,
      )}
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,oklch(0.82_0.16_80),oklch(0.72_0.17_55))] text-white shadow-md"
      >
        <Bot className="size-5" />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex flex-wrap items-center gap-x-2 font-semibold">
          <ShieldAlert className="size-4 shrink-0 text-amber-700" aria-hidden />
          AI-generated draft – requires provider review
        </p>
        {!compact && (
          <p className="mt-0.5 text-amber-900/80">
            {children ??
              "Nothing here is part of the medical record until a provider reviews, edits and approves a note."}
          </p>
        )}
      </div>
    </div>
  );
}
