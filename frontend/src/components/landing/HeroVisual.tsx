import { CalendarCheck, CheckCircle2, HeartPulse, ShieldCheck, Sparkles } from "lucide-react";
import { Ecg, GradientAvatar } from "@/components/ui-extras";

/** Floating "product" cards for the hero: an AI draft note, an appointment, live vitals, coverage. */
export function HeroVisual() {
  return (
    <div className="relative mx-auto h-[30rem] w-full max-w-xl select-none" aria-hidden>
      {/* soft halo */}
      <div className="absolute inset-8 rounded-full bg-[oklch(0.6_0.18_250/0.25)] blur-3xl" />

      {/* AI draft note */}
      <div
        className="glass-dark animate-float absolute top-0 left-0 w-[19rem] rounded-2xl p-4 sm:left-4"
        style={{ "--i": 0, "--r": "-2deg" } as React.CSSProperties}
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Sparkles className="size-3.5 text-[oklch(0.85_0.13_195)]" />
            AI draft · SOAP note
          </span>
          <span className="rounded-full bg-amber-300/15 px-2 py-0.5 text-[0.65rem] font-semibold tracking-wide text-amber-200 uppercase">
            Draft
          </span>
        </div>
        <div className="space-y-2">
          {[92, 100, 78, 64].map((w, i) => (
            <div
              key={i}
              className="h-2 rounded-full bg-gradient-to-r from-white/25 to-white/5"
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[0.7rem] text-white/60">Needs provider review</span>
          <span className="flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-900">
            <CheckCircle2 className="size-3.5 text-teal-600" />
            Approve
          </span>
        </div>
      </div>

      {/* appointment */}
      <div
        className="glass-dark animate-float absolute top-36 right-0 w-[17rem] rounded-2xl p-4 sm:right-2"
        style={{ "--i": 1, "--r": "2.5deg" } as React.CSSProperties}
      >
        <div className="mb-3 flex items-center gap-3">
          <GradientAvatar name="Jordan Ellis" initials="JE" />
          <div>
            <p className="text-sm font-semibold text-white">Jordan Ellis</p>
            <p className="text-xs text-white/60">Follow-up · Dr. Chen</p>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-white/8 px-3 py-2 text-xs text-white/80">
          <span className="flex items-center gap-1.5">
            <CalendarCheck className="size-3.5 text-[oklch(0.85_0.13_195)]" />
            Tue · 9:30 AM
          </span>
          <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 font-medium text-emerald-200">
            Booked
          </span>
        </div>
      </div>

      {/* vitals */}
      <div
        className="glass-dark animate-float absolute bottom-6 left-0 w-[16rem] rounded-2xl p-4 sm:left-10"
        style={{ "--i": 2, "--r": "-1deg" } as React.CSSProperties}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-white/70">
            <HeartPulse className="size-3.5 text-rose-300" />
            Heart rate
          </span>
          <span className="font-heading text-xl font-semibold text-white">
            72 <span className="text-xs font-normal text-white/60">bpm</span>
          </span>
        </div>
        <Ecg className="mt-1" />
      </div>

      {/* coverage */}
      <div
        className="glass-dark animate-float absolute right-6 bottom-0 flex items-center gap-3 rounded-2xl px-4 py-3 sm:right-16"
        style={{ "--i": 3, "--r": "1.5deg" } as React.CSSProperties}
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Coverage active</p>
          <p className="text-[0.7rem] text-white/60">Simulated payer check</p>
        </div>
      </div>
    </div>
  );
}
