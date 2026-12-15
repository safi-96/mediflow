import { ShieldCheck } from "lucide-react";
import { Ecg } from "@/components/ui-extras";

/** Small reassurance card at the bottom of the sidebar. */
export function SidebarFooter() {
  return (
    <div className="glass-dark relative overflow-hidden rounded-2xl p-3.5">
      <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-white">
        <ShieldCheck className="size-4 text-[oklch(0.85_0.13_195)]" aria-hidden />
        Secure &amp; audited
      </div>
      <p className="text-[0.72rem] leading-relaxed text-sidebar-foreground/70">
        Every sensitive action is logged. AI output stays a draft until a provider approves it.
      </p>
      <Ecg className="mt-2 h-6 opacity-80" />
    </div>
  );
}
