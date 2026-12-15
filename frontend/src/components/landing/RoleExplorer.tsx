"use client";

import { ArrowRight, Check, ShieldCheck, Stethoscope, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { IconTile, type IconTone } from "@/components/ui-extras";
import { cn } from "@/lib/utils";

const ROLES = [
  {
    key: "patient",
    label: "Patients",
    icon: UserRound,
    tone: "indigo" as IconTone,
    headline: "Care that fits around your life",
    points: [
      "Self-register and finish your profile in a minute",
      "Book, reschedule or cancel visits yourself",
      "Complete intake forms and upload documents",
    ],
  },
  {
    key: "provider",
    label: "Providers",
    icon: Stethoscope,
    tone: "teal" as IconTone,
    headline: "Less typing, more time with patients",
    points: [
      "See today's schedule and every patient record",
      "Review AI summaries with source citations",
      "Edit, then approve notes: nothing is final without you",
    ],
  },
  {
    key: "reception",
    label: "Reception",
    icon: Users,
    tone: "violet" as IconTone,
    headline: "A front desk that never loses track",
    points: [
      "Search, register and update patients in seconds",
      "Schedule on behalf of patients, check them in",
      "Capture insurance and run simulated eligibility checks",
    ],
  },
  {
    key: "admin",
    label: "Administrators",
    icon: ShieldCheck,
    tone: "emerald" as IconTone,
    headline: "Total visibility and control",
    points: [
      "Manage users, roles and provider settings",
      "Review the permission matrix at a glance",
      "Filter a complete audit trail of every sensitive action",
    ],
  },
];

/** Tabbed explorer: pick a role and see what the product does for them. */
export function RoleExplorer() {
  const [active, setActive] = useState(0);
  const role = ROLES[active];
  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <div
        role="tablist"
        aria-label="Choose a role"
        className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible"
      >
        {ROLES.map((r, i) => (
          <button
            key={r.key}
            role="tab"
            id={`role-tab-${r.key}`}
            aria-selected={i === active}
            aria-controls="role-panel"
            onClick={() => setActive(i)}
            className={cn(
              "group/tile flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium outline-none transition-all duration-300 focus-visible:ring-3 focus-visible:ring-ring/50",
              i === active
                ? "gradient-border glass soft-shadow text-foreground lg:translate-x-1"
                : "border-transparent text-muted-foreground hover:bg-white/60 hover:text-foreground",
            )}
          >
            <IconTile icon={r.icon} tone={r.tone} size="sm" />
            {r.label}
          </button>
        ))}
      </div>

      <div
        key={role.key}
        id="role-panel"
        role="tabpanel"
        aria-labelledby={`role-tab-${role.key}`}
        className="animate-fade-up gradient-border glass soft-shadow rounded-3xl p-7 sm:p-9"
      >
        <h3 className="text-2xl font-semibold text-balance">{role.headline}</h3>
        <ul className="mt-6 space-y-4">
          {role.points.map((p, i) => (
            <li
              key={p}
              className="animate-fade-up flex items-start gap-3"
              style={{ "--i": i + 1 } as React.CSSProperties}
            >
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                <Check className="size-3.5" aria-hidden />
              </span>
              <span className="text-muted-foreground">{p}</span>
            </li>
          ))}
        </ul>
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "mt-8")}>
          Try the {role.label.toLowerCase().replace(/s$/, "")} view
          <ArrowRight aria-hidden />
        </Link>
      </div>
    </div>
  );
}
