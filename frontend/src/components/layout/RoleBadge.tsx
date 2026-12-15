import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

/** Tinted pills with dark text keep every role badge above 4.5:1 contrast. */
const ROLE_STYLES: Record<Role, string> = {
  patient: "border-sky-200 bg-sky-100/90 text-sky-900",
  provider: "border-teal-200 bg-teal-100/90 text-teal-900",
  receptionist: "border-violet-200 bg-violet-100/90 text-violet-900",
  admin: "border-slate-300 bg-slate-200/90 text-slate-900",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <Badge variant="outline" className={cn("font-medium", ROLE_STYLES[role], className)}>
      {ROLE_LABELS[role]}
    </Badge>
  );
}
