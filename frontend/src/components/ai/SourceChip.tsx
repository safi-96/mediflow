import { ClipboardList, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SourceRef } from "@/types";

export function sourceLabel(s: SourceRef) {
  return `${s.label ?? (s.kind === "intake" ? "Intake form" : "Document")}${s.page ? ` p.${s.page}` : ""}`;
}

/** Clickable pill that opens the source text with the snippet highlighted. `n` shows a citation number. */
export function SourceChip({
  source,
  onOpen,
  n,
  className,
}: {
  source: SourceRef;
  onOpen: (s: SourceRef) => void;
  n?: number;
  className?: string;
}) {
  const Icon = source.kind === "intake" ? ClipboardList : FileText;
  return (
    <button
      type="button"
      data-testid="source-chip"
      onClick={() => onOpen(source)}
      title={`Open source: “${source.snippet}”`}
      aria-label={`Open source${n ? ` ${n}` : ""}: ${sourceLabel(source)}`}
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border border-primary/25 bg-primary/5 px-2 py-0.5 text-xs font-medium text-primary transition-colors outline-none hover:border-primary/50 hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      {n !== undefined ? (
        <span className="font-semibold tabular-nums">[{n}]</span>
      ) : (
        <Icon className="size-3 shrink-0" aria-hidden />
      )}
      <span className="truncate">{sourceLabel(source)}</span>
    </button>
  );
}
