import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DetailRow {
  label: string;
  value?: ReactNode;
}

/** Label/value pairs. Empty values render as a muted "Not provided". */
export function DetailsList({ rows, className }: { rows: DetailRow[]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 sm:grid-cols-2", className)}>
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground">{row.label}</dt>
          <dd className="mt-0.5 break-words text-sm">
            {row.value || <span className="text-muted-foreground">Not provided</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
