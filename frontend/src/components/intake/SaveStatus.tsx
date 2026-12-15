import { format } from "date-fns";
import { CircleAlert, CloudCheck, Loader2, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SaveState } from "./useAutosave";

/** "Saving… / Saved at 2:41 PM / Couldn't save" with an icon so it never relies on colour alone. */
export function SaveStatus({ state, className }: { state: SaveState; className?: string }) {
  const base = "inline-flex items-center gap-1.5 text-xs font-medium";
  return (
    <p role="status" aria-live="polite" className={cn(base, className)} data-testid="save-status">
      {state.kind === "saving" ? (
        <>
          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          <span className="text-muted-foreground">Saving…</span>
        </>
      ) : state.kind === "saved" ? (
        <>
          <CloudCheck className="size-3.5 text-emerald-600" aria-hidden />
          <span className="text-emerald-700">Draft saved {format(state.at, "h:mm a")}</span>
        </>
      ) : state.kind === "error" ? (
        <>
          <CircleAlert className="size-3.5 text-destructive" aria-hidden />
          <span className="text-destructive">
            Couldn&apos;t save. We&apos;ll retry as you type.
          </span>
        </>
      ) : state.kind === "pending" ? (
        <>
          <PencilLine className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="text-muted-foreground">Unsaved changes</span>
        </>
      ) : (
        <>
          <CloudCheck className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="text-muted-foreground">Autosaves as you type</span>
        </>
      )}
    </p>
  );
}
