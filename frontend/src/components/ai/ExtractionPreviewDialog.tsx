"use client";

import {
  Activity,
  AlertTriangle,
  FlaskConical,
  HeartPulse,
  Lightbulb,
  Pill,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useExtraction } from "@/lib/hooks";
import type { PatientDocument } from "@/types";

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-white/70 p-3.5">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-primary" aria-hidden />
        {title}
      </h3>
      <ul className="space-y-1 text-sm">{children}</ul>
    </section>
  );
}

/**
 * What we found in a document, in plain words, for the patient. Read-only, no scores. It says plainly
 * that a provider will review it and that it is not part of the medical record yet.
 */
export function ExtractionPreviewDialog({
  document: doc,
  onClose,
}: {
  document: PatientDocument | null;
  onClose: () => void;
}) {
  const q = useExtraction(doc?.id ?? null);
  const x = q.data;
  const hasAnything =
    x &&
    x.medications.length +
      x.allergies.length +
      x.diagnoses.length +
      x.vitals.length +
      x.labResults.length +
      x.recommendations.length >
      0;

  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-xl">
        {doc && (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle>What we found in this document</DialogTitle>
              <DialogDescription className="truncate">{doc.fileName}</DialogDescription>
            </DialogHeader>
            <div className="min-h-0 space-y-3 overflow-auto pr-1" data-testid="extraction-preview">
              {q.isLoading ? (
                <>
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-24 w-full" />
                </>
              ) : q.error ? (
                <ErrorState
                  error={q.error}
                  title="We couldn't load the results"
                  onRetry={() => q.refetch()}
                />
              ) : !x ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  There are no results for this document yet.
                </p>
              ) : (
                <>
                  <p className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-sm text-teal-950">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      This was read automatically and may contain mistakes. Your care team will
                      review it before anything is added to your record. It is not medical advice.
                    </span>
                  </p>
                  {x.summary && <p className="text-sm text-muted-foreground">{x.summary}</p>}
                  {!hasAnything && (
                    <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                      We couldn&apos;t pick out any medicines, results or conditions from this
                      document. Your provider can still read it.
                    </p>
                  )}
                  {x.medications.length > 0 && (
                    <Section icon={Pill} title="Medicines">
                      {x.medications.map((m) => (
                        <li key={m.name + (m.dose ?? "")}>
                          <span className="font-medium">{m.name}</span>
                          {[m.dose, m.frequency].filter(Boolean).length > 0 && (
                            <span className="text-muted-foreground">
                              {" "}
                              — {[m.dose, m.frequency].filter(Boolean).join(", ")}
                            </span>
                          )}
                        </li>
                      ))}
                    </Section>
                  )}
                  {x.allergies.length > 0 && (
                    <Section icon={AlertTriangle} title="Allergies">
                      {x.allergies.map((a) => (
                        <li key={a.substance}>
                          <span className="font-medium">{a.substance}</span>
                          {a.reaction && (
                            <span className="text-muted-foreground"> — {a.reaction}</span>
                          )}
                        </li>
                      ))}
                    </Section>
                  )}
                  {x.diagnoses.length > 0 && (
                    <Section icon={Stethoscope} title="Health conditions mentioned">
                      {x.diagnoses.map((d) => (
                        <li key={d.coding.display}>{d.coding.display}</li>
                      ))}
                    </Section>
                  )}
                  {x.vitals.length > 0 && (
                    <Section icon={HeartPulse} title="Measurements">
                      {x.vitals.map((v) => (
                        <li key={v.name}>
                          <span className="font-medium">{v.name}:</span> {v.value} {v.unit}
                        </li>
                      ))}
                    </Section>
                  )}
                  {x.labResults.length > 0 && (
                    <Section icon={FlaskConical} title="Test results">
                      {x.labResults.map((l) => (
                        <li key={l.name} className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-medium">{l.name}:</span>
                          <span>
                            {l.value} {l.unit}
                          </span>
                          {l.flag && l.flag.toLowerCase() !== "normal" && (
                            <span className="rounded-full bg-amber-100 px-1.5 text-xs font-medium text-amber-900">
                              {l.flag}
                            </span>
                          )}
                        </li>
                      ))}
                    </Section>
                  )}
                  {x.recommendations.length > 0 && (
                    <Section icon={Lightbulb} title="What the document suggests">
                      {x.recommendations.map((r) => (
                        <li key={r.text}>{r.text}</li>
                      ))}
                    </Section>
                  )}
                  {x.missingInformation.length > 0 && (
                    <Section icon={Activity} title="Needs a second look">
                      {x.missingInformation.map((m) => (
                        <li key={m} className="text-muted-foreground">
                          {m}
                        </li>
                      ))}
                    </Section>
                  )}
                </>
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={onClose}>Close</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
