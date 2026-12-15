import { CheckCircle2, CircleAlert, Loader2, UploadCloud, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DOC_STATUS_LABELS } from "@/lib/documents/files";
import { cn } from "@/lib/utils";
import type { DocumentStatus } from "@/types";

const STYLES: Record<DocumentStatus, { pill: string; icon: LucideIcon; spin?: boolean }> = {
  uploaded: { pill: "border-sky-200 bg-sky-50 text-sky-900", icon: UploadCloud },
  processing: {
    pill: "border-amber-200 bg-amber-50 text-amber-900",
    icon: Loader2,
    spin: true,
  },
  processed: { pill: "border-emerald-200 bg-emerald-50 text-emerald-800", icon: CheckCircle2 },
  failed: { pill: "border-rose-200 bg-rose-50 text-rose-800", icon: CircleAlert },
};

/** uploaded / processing / processed / failed. The icon repeats the meaning so colour is never alone. */
export function DocumentStatusChip({
  status,
  className,
}: {
  status: DocumentStatus;
  className?: string;
}) {
  const s = STYLES[status];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", s.pill, className)}>
      <s.icon
        className={cn("size-3", s.spin && "animate-spin motion-reduce:animate-none")}
        aria-hidden
      />
      {DOC_STATUS_LABELS[status]}
    </Badge>
  );
}
