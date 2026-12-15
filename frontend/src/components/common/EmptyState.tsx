import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconTile } from "@/components/ui-extras";
import { cn } from "@/lib/utils";

/** Friendly "nothing here yet" block, optionally with a call to action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-4 py-12 text-center", className)}>
      {Icon && (
        <div className="animate-float">
          <IconTile icon={Icon} size="lg" tone="indigo" />
        </div>
      )}
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}
