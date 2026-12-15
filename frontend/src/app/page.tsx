import {
  Brain,
  CalendarCheck,
  ClipboardList,
  Lock,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/layout/Brand";
import { DemoBadge } from "@/components/layout/DemoBadge";
import { HeaderAuthButtons } from "@/components/layout/HeaderAuthButtons";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Users,
    title: "Patient management",
    text: "Registration, demographics, search and status in one place.",
  },
  {
    icon: CalendarCheck,
    title: "Smart scheduling",
    text: "Provider availability, booking, rescheduling and a calendar view.",
  },
  {
    icon: ClipboardList,
    title: "Clinical records",
    text: "Encounters, notes, diagnoses, medications, allergies and vitals.",
  },
  {
    icon: Brain,
    title: "AI-assisted documentation",
    text: "Extract from uploads, draft structured notes, and flag what is missing. Always a draft until a provider approves.",
  },
  {
    icon: ShieldCheck,
    title: "Insurance eligibility",
    text: "Simulated payer checks with coverage status and verification history.",
  },
  {
    icon: Lock,
    title: "Audit & security",
    text: "Role-based access and a full trail of who viewed or changed what.",
  },
];

const ROLES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: UserRound,
    title: "Patients",
    text: "Book visits, complete intake forms, upload documents.",
  },
  {
    icon: Stethoscope,
    title: "Providers",
    text: "Review AI summaries, edit and approve clinical notes.",
  },
  { icon: Users, title: "Reception", text: "Register patients and manage the schedule." },
  {
    icon: ShieldCheck,
    title: "Administrators",
    text: "Manage users, permissions and audit records.",
  },
];

const STEPS = [
  "Patient creates an account and completes their profile",
  "Books an appointment and fills in the intake form",
  "Uploads a sample medical document",
  "AI extracts information and drafts a structured summary",
  "Provider reviews, edits and approves the note",
  "Every sensitive action lands in the audit trail",
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Brand />
          <HeaderAuthButtons />
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <section className="bg-gradient-to-b from-accent/70 to-background">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center sm:px-6 sm:py-24">
            <DemoBadge />
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Healthcare workflows, connected from booking to approved clinical note
            </h1>
            <p className="max-w-2xl text-lg text-muted-foreground text-balance">
              MediFlow brings patients, providers and front-desk staff onto one platform, with
              AI-assisted documentation that a provider always reviews and approves.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className={cn(buttonVariants({ size: "lg" }), "h-10 px-5 text-base")}
              >
                Log in
              </Link>
              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-10 px-5 text-base",
                )}
              >
                Create patient account
              </Link>
            </div>
            <p className="text-sm text-muted-foreground">
              Just exploring? Use the one-click demo accounts on the login page.
            </p>
          </div>
        </section>

        <section
          className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6"
          aria-labelledby="features-heading"
        >
          <h2 id="features-heading" className="mb-6 text-2xl font-semibold tracking-tight">
            Everything in one platform
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <Card key={f.title}>
                <CardHeader>
                  <span className="mb-2 flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <f.icon className="size-5" aria-hidden />
                  </span>
                  <CardTitle>{f.title}</CardTitle>
                  <CardDescription>{f.text}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="bg-muted/60" aria-labelledby="roles-heading">
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2">
            <div>
              <h2 id="roles-heading" className="mb-4 text-2xl font-semibold tracking-tight">
                Built for four roles
              </h2>
              <ul className="space-y-4">
                {ROLES.map((r) => (
                  <li key={r.title} className="flex gap-3">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-primary ring-1 ring-border">
                      <r.icon className="size-4.5" aria-hidden />
                    </span>
                    <div>
                      <p className="font-medium">{r.title}</p>
                      <p className="text-sm text-muted-foreground">{r.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="mb-4 text-2xl font-semibold tracking-tight">The demo workflow</h2>
              <ol className="space-y-3">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex items-start gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                      {i + 1}
                    </span>
                    <span className="text-sm">{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:px-6">
          <span>MediFlow · a demonstration platform</span>
          <DemoBadge />
        </div>
      </footer>
    </div>
  );
}
