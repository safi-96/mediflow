import { BadgeCheck, FilePenLine, Sparkles, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { NoteStatus } from "@/types";

const STYLE: Record<NoteStatus, { label: string; pill: string; icon: LucideIcon }> = {
  ai_draft: {
    label: "Unapproved draft · AI",
    pill: "border-amber-300 bg-amber-50 text-amber-900",
    icon: Sparkles,
  },
  provider_edited: {
    label: "Unapproved draft · edited",
    pill: "border-amber-300 bg-amber-50 text-amber-900",
    icon: FilePenLine,
  },
  approved: {
    label: "Approved",
    pill: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: BadgeCheck,
  },
};

/** Anything not approved reads "Unapproved draft", so a draft can never pass for the official record. */
export function NoteStatusBadge({ status, className }: { status: NoteStatus; className?: string }) {
  const s = STYLE[status];
  return (
    <Badge
      variant="outline"
      data-testid="note-status"
      data-status={status}
      className={cn("gap-1.5 font-medium", s.pill, className)}
    >
      <s.icon className="size-3" aria-hidden />
      {s.label}
    </Badge>
  );
}
