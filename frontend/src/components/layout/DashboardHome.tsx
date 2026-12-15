"use client";

import { ArrowUpRight, CheckCircle2, UserCheck, UserMinus, Users } from "lucide-react";
import Link from "next/link";
import { ProfileCompletionBanner } from "@/components/patients/ProfileCompletionBanner";
import { Aurora, Ecg, ICON_TONES, IconTile, Spotlight, StatTile } from "@/components/ui-extras";
import { useAuth } from "@/lib/auth";
import { usePatientStats } from "@/lib/hooks";
import { navFor } from "@/lib/nav";
import { ROLE_LABELS } from "@/lib/rbac";

const SUBTITLES = {
  patient: "Manage your visits, forms and documents in one calm place.",
  provider: "Your patients, schedule and notes, ready when you are.",
  receptionist: "Register patients and keep the schedule moving.",
  admin: "Users, permissions and a complete audit trail.",
} as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Role dashboard: a welcome hero, live headline numbers (staff roles) and shortcuts to every area. */
export function DashboardHome() {
  const { user, role, can } = useAuth();
  const showStats = can("patient.search");
  const stats = usePatientStats(showStats);
  if (!user || !role) return null;

  const links = navFor(role).filter((i) => !i.href.match(/^\/[a-z]+$/));
  const first = user.displayName.replace(/^Dr\.\s*/i, "").split(" ")[0];

  return (
    <>
      <section className="animate-fade-up bg-aurora relative mb-8 overflow-hidden rounded-3xl p-7 shadow-[0_30px_60px_-30px_oklch(0.2_0.1_268/0.8)] sm:p-10">
        <Aurora />
        <div className="relative max-w-2xl">
          <span className="glass-dark inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-white/90">
            <span className="size-1.5 rounded-full bg-[oklch(0.8_0.15_190)]" aria-hidden />
            {ROLE_LABELS[role]} workspace
          </span>
          <h1 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">
            {greeting()}, <span className="gradient-text">{first}</span>
          </h1>
          <p className="mt-2 max-w-lg text-sm text-white/70 sm:text-base">{SUBTITLES[role]}</p>
          <Ecg className="mt-6 max-w-xs" />
        </div>
      </section>

      {role === "patient" && <ProfileCompletionBanner />}

      {showStats && (
        <section
          aria-label="Patient overview"
          className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <StatTile
            index={0}
            label="Total patients"
            value={stats.data?.total}
            loading={stats.isLoading}
            icon={Users}
            tone="teal"
            hint="Across all statuses"
          />
          <StatTile
            index={1}
            label="Active"
            value={stats.data?.active}
            loading={stats.isLoading}
            icon={UserCheck}
            tone="emerald"
            hint="Can sign in and book"
          />
          <StatTile
            index={2}
            label="Inactive"
            value={stats.data?.inactive}
            loading={stats.isLoading}
            icon={UserMinus}
            tone="amber"
            hint="Account paused"
          />
          <StatTile
            index={3}
            label="Archived"
            value={stats.data?.archived}
            loading={stats.isLoading}
            icon={CheckCircle2}
            tone="indigo"
            hint="Closed records"
          />
        </section>
      )}

      <h2 className="mb-4 text-lg font-semibold">Jump in</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((item, i) => (
          <Spotlight
            key={item.href}
            className="group/tile animate-fade-up lift gradient-border rounded-2xl bg-card/85 backdrop-blur-xl soft-shadow"
            style={{ "--i": i + 2 } as React.CSSProperties}
          >
            <Link
              href={item.href}
              className="flex h-full flex-col gap-4 rounded-2xl p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <div className="flex items-start justify-between">
                <IconTile icon={item.icon} tone={ICON_TONES[i % ICON_TONES.length]} />
                <ArrowUpRight
                  className="size-5 text-muted-foreground transition-all duration-300 group-hover/tile:translate-x-0.5 group-hover/tile:-translate-y-0.5 group-hover/tile:text-primary"
                  aria-hidden
                />
              </div>
              <div>
                <p className="font-heading font-semibold">{item.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
              </div>
            </Link>
          </Spotlight>
        ))}
      </div>
    </>
  );
}
