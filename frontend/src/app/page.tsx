import {
  ArrowRight,
  Brain,
  CalendarCheck,
  ClipboardList,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { HeroVisual } from "@/components/landing/HeroVisual";
import { RoleExplorer } from "@/components/landing/RoleExplorer";
import { Brand } from "@/components/layout/Brand";
import { DemoBadge } from "@/components/layout/DemoBadge";
import { HeaderAuthButtons } from "@/components/layout/HeaderAuthButtons";
import { buttonVariants } from "@/components/ui/button";
import { Aurora, CountUp, IconTile, Spotlight, type IconTone } from "@/components/ui-extras";
import { cn } from "@/lib/utils";

const FEATURES: {
  icon: LucideIcon;
  tone: IconTone;
  title: string;
  text: string;
  span?: string;
}[] = [
  {
    icon: Brain,
    tone: "violet",
    title: "AI-assisted documentation",
    text: "Extract from uploads, summarise, and draft structured notes with source citations and missing-info flags. Always a draft until a provider approves it.",
    span: "lg:col-span-2",
  },
  {
    icon: Users,
    tone: "teal",
    title: "Patient management",
    text: "Registration, demographics, powerful search and status control.",
  },
  {
    icon: CalendarCheck,
    tone: "indigo",
    title: "Smart scheduling",
    text: "Availability, booking, rescheduling and no double-booking, ever.",
  },
  {
    icon: ClipboardList,
    tone: "emerald",
    title: "Clinical records",
    text: "Encounters, notes, diagnoses, medications, allergies and vitals, all in one timeline-ready record.",
    span: "lg:col-span-2",
  },
  {
    icon: ShieldCheck,
    tone: "amber",
    title: "Insurance eligibility",
    text: "Simulated payer checks with coverage status and a full verification history for every policy.",
    span: "lg:col-span-2",
  },
  {
    icon: Lock,
    tone: "rose",
    title: "Audit & security",
    text: "Role-based access and a full trail of who viewed or changed what.",
  },
];

const STEPS = [
  ["Sign up", "A patient creates an account and completes their profile."],
  ["Book", "Picks a provider and time, then fills in the intake form."],
  ["Upload", "Adds a sample medical document."],
  ["AI drafts", "Information is extracted and a structured summary is drafted."],
  ["Provider approves", "The provider reviews, edits and approves the note."],
  ["Audit trail", "Every sensitive action is recorded for administrators."],
];

const STATS = [
  { value: 4, label: "Roles" },
  { value: 6, label: "Core modules" },
  { value: 16, label: "Data entities" },
  { value: 100, label: "% of sensitive actions audited" },
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* ------------------------------------------------------------------ hero */}
      <div className="bg-aurora relative isolate overflow-hidden">
        <Aurora />
        <header className="relative z-20 mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Brand tone="dark" />
          <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
            {[
              ["Features", "#features"],
              ["Roles", "#roles"],
              ["Workflow", "#workflow"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="rounded-full px-4 py-2 text-sm font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                {label}
              </a>
            ))}
          </nav>
          <HeaderAuthButtons />
        </header>

        <main id="main-content" className="relative z-10">
          <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-10 pb-24 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-32">
            <div>
              <span className="glass-dark animate-fade-up inline-flex items-center gap-2 rounded-full py-1.5 pr-4 pl-2 text-xs font-medium text-white/90">
                <span className="flex size-5 items-center justify-center rounded-full bg-brand">
                  <Sparkles className="size-3" aria-hidden />
                </span>
                AI-assisted · always provider-approved
              </span>
              <h1
                className="animate-fade-up mt-6 text-4xl leading-[1.05] font-semibold text-balance text-white sm:text-6xl"
                style={{ "--i": 1 } as React.CSSProperties}
              >
                Healthcare workflows,{" "}
                <span className="gradient-text">connected from booking to approved note</span>
              </h1>
              <p
                className="animate-fade-up mt-6 max-w-xl text-lg text-balance text-white/70"
                style={{ "--i": 2 } as React.CSSProperties}
              >
                MediFlow brings patients, providers and front-desk staff onto one platform, with
                documentation that writes itself and a provider who always has the last word.
              </p>
              <div
                className="animate-fade-up mt-9 flex flex-wrap gap-3"
                style={{ "--i": 3 } as React.CSSProperties}
              >
                <Link
                  href="/login"
                  className={cn(buttonVariants({ size: "lg" }), "glow-ring h-12 px-6 text-base")}
                >
                  Explore the live demo
                  <ArrowRight aria-hidden />
                </Link>
                <Link
                  href="/register"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "glass-dark h-12 border-white/20 bg-white/5 px-6 text-base text-white hover:border-white/40 hover:bg-white/12 hover:text-white",
                  )}
                >
                  Create patient account
                </Link>
              </div>
              <p
                className="animate-fade-up mt-5 text-sm text-white/50"
                style={{ "--i": 4 } as React.CSSProperties}
              >
                One-click demo accounts for every role on the login page. No real data, ever.
              </p>
            </div>
            <div
              className="animate-fade-up hidden sm:block"
              style={{ "--i": 3 } as React.CSSProperties}
            >
              <HeroVisual />
            </div>
          </section>
        </main>
      </div>

      {/* ------------------------------------------------------------------ stats strip */}
      <section
        aria-label="At a glance"
        className="relative z-10 mx-auto -mt-12 w-full max-w-5xl px-4 sm:px-6"
      >
        <div className="gradient-border soft-shadow grid grid-cols-2 gap-y-6 rounded-3xl bg-white/95 px-4 py-7 backdrop-blur-xl sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="text-center">
              <p className="font-heading text-4xl font-semibold">
                <span className="gradient-text-dark">
                  <CountUp value={s.value} />
                </span>
              </p>
              <p className="mt-1 px-2 text-sm text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ features */}
      <section
        id="features"
        className="mx-auto w-full max-w-6xl scroll-mt-8 px-4 py-24 sm:px-6"
        aria-labelledby="features-heading"
      >
        <div className="reveal mx-auto mb-12 max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">Platform</p>
          <h2
            id="features-heading"
            className="mt-3 text-3xl font-semibold text-balance sm:text-4xl"
          >
            Everything a modern clinic runs on, in one flow
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Spotlight
              key={f.title}
              className={cn(
                "reveal group/tile lift gradient-border rounded-3xl bg-card/80 p-7 backdrop-blur-xl soft-shadow",
                f.span,
              )}
            >
              <IconTile icon={f.icon} tone={f.tone} size="lg" />
              <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </Spotlight>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ roles */}
      <section
        id="roles"
        className="scroll-mt-8 border-y border-white/60 bg-white/40 backdrop-blur"
        aria-labelledby="roles-heading"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
          <div className="reveal mb-12 max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
              Built for four roles
            </p>
            <h2 id="roles-heading" className="mt-3 text-3xl font-semibold text-balance sm:text-4xl">
              One platform, a tailored experience for everyone
            </h2>
          </div>
          <div className="reveal">
            <RoleExplorer />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ workflow */}
      <section
        id="workflow"
        className="mx-auto w-full max-w-6xl scroll-mt-8 px-4 py-24 sm:px-6"
        aria-labelledby="workflow-heading"
      >
        <div className="reveal mx-auto mb-14 max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            The demo workflow
          </p>
          <h2
            id="workflow-heading"
            className="mt-3 text-3xl font-semibold text-balance sm:text-4xl"
          >
            From first click to approved clinical note
          </h2>
        </div>
        <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li
              key={title}
              className="reveal group/tile lift gradient-border glass soft-shadow relative rounded-3xl p-6"
            >
              <span className="mb-4 flex size-10 items-center justify-center rounded-xl bg-brand font-heading text-sm font-semibold text-white shadow-[0_8px_18px_-8px_oklch(0.45_0.14_240/0.8)] transition-transform duration-300 group-hover/tile:scale-110">
                {i + 1}
              </span>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------------ call to action */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
        <div className="bg-aurora reveal relative isolate overflow-hidden rounded-[2rem] px-6 py-16 text-center shadow-[0_40px_80px_-40px_oklch(0.2_0.1_268/0.9)]">
          <Aurora />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-semibold text-balance text-white sm:text-4xl">
              See the whole flow in two minutes
            </h2>
            <p className="mt-4 text-white/70">
              Jump into any role with one click and follow a patient from sign-up to an approved
              note.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className={cn(buttonVariants({ size: "lg" }), "glow-ring h-12 px-6 text-base")}
              >
                Open the demo
                <ArrowRight aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/60 bg-white/40 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:px-6">
          <span>MediFlow · a demonstration platform</span>
          <DemoBadge />
        </div>
      </footer>
    </div>
  );
}
