import { format, parseISO } from "date-fns";
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Cigarette,
  HeartPulse,
  History,
  Pill,
  ShieldAlert,
  Stethoscope,
  Wine,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { ALCOHOL_LABELS, SMOKING_LABELS } from "@/lib/intake/intake";
import { cn } from "@/lib/utils";
import type { IntakeForm, Severity } from "@/types";

const SEVERITY_STYLES: Record<Severity, string> = {
  mild: "border-amber-200 bg-amber-50 text-amber-900",
  moderate: "border-orange-200 bg-orange-50 text-orange-900",
  severe: "border-rose-200 bg-rose-50 text-rose-800",
};

function Block({
  icon: Icon,
  title,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("rounded-2xl border bg-white/75 p-4 backdrop-blur sm:p-5", className)}
      aria-label={title}
    >
      <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-4 text-primary" aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  );
}

const None = ({ children = "Not provided" }: { children?: string }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

/** Read-only view of a submitted form. Shared by the patient (locked) and the provider. */
export function IntakeSummary({ form }: { form: IntakeForm }) {
  const d = form.data;
  const sev = d.symptoms.severity;
  return (
    <div className="space-y-4" data-testid="intake-summary">
      <Block icon={Stethoscope} title="Reason for visit">
        <p className="font-heading text-lg font-semibold break-words">{d.chiefComplaint}</p>
      </Block>

      <div className="grid gap-4 md:grid-cols-2">
        <Block icon={Activity} title="Symptoms">
          {d.symptoms.description || d.symptoms.onset || sev !== undefined ? (
            <div className="space-y-2 text-sm">
              {d.symptoms.description && <p className="break-words">{d.symptoms.description}</p>}
              {d.symptoms.onset && (
                <p className="text-muted-foreground">
                  Started: <span className="text-foreground">{d.symptoms.onset}</span>
                </p>
              )}
              {sev !== undefined && (
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground">Severity</span>
                  <div
                    role="img"
                    aria-label={`Severity ${sev} out of 10`}
                    className="h-2 w-28 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,oklch(0.78_0.15_160),oklch(0.78_0.17_75),oklch(0.65_0.22_20))]"
                      style={{ width: `${sev * 10}%` }}
                    />
                  </div>
                  <span className="font-medium tabular-nums">{sev}/10</span>
                </div>
              )}
            </div>
          ) : (
            <None />
          )}
        </Block>

        <Block icon={Pill} title="Current medications">
          {d.noMedications ? (
            <None>Takes no medications</None>
          ) : d.medications.length === 0 ? (
            <None />
          ) : (
            <ul className="space-y-2 text-sm">
              {d.medications.map((m, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-muted-foreground">
                    {[m.dose, m.frequency].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block icon={ShieldAlert} title="Allergies">
          {d.noKnownAllergies ? (
            <None>No known allergies</None>
          ) : d.allergies.length === 0 ? (
            <None />
          ) : (
            <ul className="space-y-2 text-sm">
              {d.allergies.map((a, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{a.substance}</span>
                  {a.reaction && <span className="text-muted-foreground">{a.reaction}</span>}
                  {a.severity && (
                    <Badge
                      variant="outline"
                      className={cn("capitalize", SEVERITY_STYLES[a.severity])}
                    >
                      {a.severity}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block icon={History} title="Medical history">
          {d.history.medical || d.history.surgical || d.history.family ? (
            <dl className="space-y-2 text-sm">
              {(
                [
                  ["Past medical", d.history.medical],
                  ["Past surgical", d.history.surgical],
                  ["Family", d.history.family],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="break-words">{v}</dd>
                  </div>
                ))}
            </dl>
          ) : (
            <None />
          )}
        </Block>
      </div>

      <Block icon={HeartPulse} title="Lifestyle">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {d.social.smoking && (
            <Badge variant="outline" className="gap-1.5 bg-white/70">
              <Cigarette className="size-3" aria-hidden />
              {SMOKING_LABELS[d.social.smoking]}
            </Badge>
          )}
          {d.social.alcohol && (
            <Badge variant="outline" className="gap-1.5 bg-white/70">
              <Wine className="size-3" aria-hidden />
              Alcohol: {ALCOHOL_LABELS[d.social.alcohol].split(" (")[0]}
            </Badge>
          )}
          {d.social.notes && (
            <span className="break-words text-muted-foreground">{d.social.notes}</span>
          )}
        </div>
      </Block>

      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <ClipboardList className="size-3.5" aria-hidden />
        <CheckCircle2 className="-ml-1 size-3.5 text-emerald-600" aria-hidden />
        Consent given
        {form.submittedAt &&
          ` · Submitted ${format(parseISO(form.submittedAt), "MMM d, yyyy 'at' h:mm a")}`}
      </p>
    </div>
  );
}
