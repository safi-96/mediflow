import type { ReactNode } from "react";
import { Aurora, GradientAvatar } from "@/components/ui-extras";
import {
  patientFullName,
  patientInitials,
  patientMrn,
  profileCompleteness,
} from "@/lib/patients/format";
import type { Patient } from "@/types";
import { PatientStatusBadge } from "./PatientStatusBadge";

/** Big header card for one patient: avatar, name, MRN, status and how complete the profile is. */
export function PatientHero({
  patient,
  actions,
  subtitle,
  headingLevel = "h1",
}: {
  patient: Patient;
  actions?: ReactNode;
  subtitle?: string;
  headingLevel?: "h1" | "h2";
}) {
  const Heading = headingLevel;
  const { percent, missing } = profileCompleteness(patient);
  return (
    <section className="animate-fade-up bg-aurora relative mb-6 overflow-hidden rounded-3xl p-6 shadow-[0_30px_60px_-34px_oklch(0.2_0.1_268/0.85)] sm:p-8">
      <Aurora />
      <div className="relative flex flex-wrap items-center gap-5">
        <div className="relative">
          <GradientAvatar
            name={patientFullName(patient)}
            initials={patientInitials(patient)}
            size="xl"
            className="ring-4 ring-white/15"
          />
          <span
            aria-hidden
            className="absolute right-0 bottom-0 size-4 rounded-full border-2 border-[oklch(0.2_0.05_268)] data-[s=active]:bg-emerald-400 data-[s=archived]:bg-slate-400 data-[s=inactive]:bg-amber-400"
            data-s={patient.status}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Heading className="font-heading text-3xl font-semibold tracking-tight text-white">
              {patientFullName(patient)}
            </Heading>
            <PatientStatusBadge status={patient.status} />
          </div>
          <p className="mt-1 text-sm text-white/65">
            {patientMrn(patient)}
            {subtitle ? ` · ${subtitle}` : ""}
          </p>
          <div className="mt-4 max-w-sm">
            <div className="mb-1.5 flex items-center justify-between text-xs text-white/70">
              <span>Profile completeness</span>
              <span className="font-semibold text-white">{percent}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile completeness"
              className="h-2 overflow-hidden rounded-full bg-white/12"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[oklch(0.8_0.14_192)] to-[oklch(0.7_0.18_285)] shadow-[0_0_12px_oklch(0.8_0.14_192/0.7)] transition-[width] duration-1000 ease-out"
                style={{ width: `${percent}%` }}
              />
            </div>
            {missing.length > 0 && (
              <p className="mt-1.5 text-xs text-white/50">Missing: {missing.join(", ")}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </section>
  );
}
