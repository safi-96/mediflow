import { Brain, ClipboardList, Lock, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "@/components/layout/Brand";
import { DemoBadge } from "@/components/layout/DemoBadge";
import { Aurora, Ecg } from "@/components/ui-extras";

const POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ClipboardList,
    title: "One connected workflow",
    text: "Booking, intake, documents and notes, together.",
  },
  {
    icon: Brain,
    title: "AI that assists, never decides",
    text: "Every draft waits for a provider's approval.",
  },
  { icon: Lock, title: "Audited by design", text: "A full trail of who viewed or changed what." },
];

/** Split-screen auth layout: a midnight brand panel beside the form. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="bg-aurora relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Aurora />
        <Brand tone="dark" className="relative" />
        <div className="relative max-w-md">
          <h2 className="animate-fade-up text-4xl leading-tight font-semibold text-balance text-white">
            Care that <span className="gradient-text">flows</span>, from first visit to final note.
          </h2>
          <ul className="mt-10 space-y-5">
            {POINTS.map((p, i) => (
              <li
                key={p.title}
                className="glass-dark animate-fade-up flex items-start gap-4 rounded-2xl p-4"
                style={{ "--i": i + 1 } as React.CSSProperties}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <p.icon className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-medium text-white">{p.title}</p>
                  <p className="text-sm text-white/60">{p.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative">
          <Ecg className="mb-4 opacity-70" />
          <DemoBadge tone="dark" />
        </div>
      </aside>

      <div className="flex min-h-screen flex-col items-center px-4 py-8">
        <div className="lg:hidden">
          <Brand />
        </div>
        <main id="main-content" className="flex w-full flex-1 items-center justify-center py-8">
          {children}
        </main>
        <div className="lg:hidden">
          <DemoBadge />
        </div>
      </div>
    </div>
  );
}
