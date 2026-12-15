import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

/** Light tinted backgrounds with dark text keep every role badge above 4.5:1 contrast. */
const ROLE_STYLES: Record<Role, string> = {
  patient: "bg-sky-100 text-sky-900",
  provider: "bg-teal-100 text-teal-900",
  receptionist: "bg-violet-100 text-violet-900",
  admin: "bg-slate-200 text-slate-900",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return <Badge className={cn(ROLE_STYLES[role], className)}>{ROLE_LABELS[role]}</Badge>;
}
