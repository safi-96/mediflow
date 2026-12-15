"use client";

import { Check, Loader2, Lock, Send, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ErrorMessageBox } from "@/components/common/ErrorMessageBox";
import { errorMessage } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { useSubmitIntake } from "@/lib/hooks";
import {
  INTAKE_SECTIONS,
  intakeProgress,
  isSectionDone,
  validateForSubmit,
} from "@/lib/intake/intake";
import { cn } from "@/lib/utils";
import type { IntakeData } from "@/types";
import {
  AllergiesSection,
  ConsentSection,
  HistorySection,
  MedicationsSection,
  ReasonSection,
  SocialSection,
  SymptomsSection,
} from "./IntakeFields";
import { SaveStatus } from "./SaveStatus";
import { useAutosave } from "./useAutosave";

/** Where each validation path lives on the page, so we can jump to the first problem. */
const SECTION_OF: Record<string, string> = {
  chiefComplaint: "reason",
  medications: "medications",
  allergies: "allergies",
  social: "social",
  consent: "consent",
};

/** The editable form: 7 sections, autosaved draft, progress sidebar, submit-and-lock. */
export function IntakeFormView({
  patientId,
  appointmentId,
  initial,
  prefilled,
}: {
  patientId: string;
  appointmentId?: string;
  initial: IntakeData;
  /** True when answers were copied from the patient's previous form. */
  prefilled?: boolean;
}) {
  const form = useForm<IntakeData>({ defaultValues: initial });
  const autosave = useAutosave(form, { patientId, appointmentId });
  const submit = useSubmitIntake();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [showPrefill, setShowPrefill] = useState(!!prefilled);

  // Manual submit errors disappear as soon as the person fixes that field.
  useEffect(() => {
    return form.subscribe({
      formState: { values: true },
      callback: ({ name }) => {
        if (!name) return;
        form.clearErrors(name as never);
        form.clearErrors(`${name.split(".")[0]}.root` as never);
      },
    });
  }, [form]);

  const values = useWatch({ control: form.control }) as IntakeData;
  const progress = intakeProgress(values);

  function review() {
    setError(undefined);
    form.clearErrors();
    const issues = validateForSubmit(form.getValues());
    if (issues.length === 0) {
      setConfirming(true);
      return;
    }
    for (const i of issues) {
      const isGroup = i.path === "medications" || i.path === "allergies";
      form.setError((isGroup ? `${i.path}.root` : i.path) as never, {
        type: "manual",
        message: i.message,
      });
    }
    const first = issues[0].path.split(".")[0];
    const target = document.getElementById(`intake-${SECTION_OF[first] ?? "reason"}`);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
    toast.error(
      issues.length === 1
        ? "One thing needs your attention"
        : `${issues.length} things need your attention`,
    );
  }

  async function confirmSubmit() {
    setError(undefined);
    autosave.stop();
    try {
      await submit.mutateAsync({ patientId, appointmentId, data: form.getValues() });
      setConfirming(false);
      toast.success("Intake form submitted");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Form {...form}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <form
          noValidate
          aria-label="Intake form"
          className="min-w-0 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            review();
          }}
        >
          {showPrefill && (
            <div
              role="status"
              className="animate-fade-up flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-sm"
            >
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p className="flex-1">
                We filled in your medications, allergies, history and lifestyle from your last form.
                Please check they&apos;re still right.
              </p>
              <button
                type="button"
                onClick={() => setShowPrefill(false)}
                className="text-xs font-medium text-primary underline-offset-2 hover:underline"
              >
                Got it
              </button>
            </div>
          )}

          <ReasonSection index={0} />
          <SymptomsSection index={1} />
          <MedicationsSection index={2} />
          <AllergiesSection index={3} />
          <HistorySection index={4} />
          <SocialSection index={5} />
          <ConsentSection index={6} />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-white/75 p-4 backdrop-blur sm:p-5">
            <SaveStatus state={autosave.state} />
            <Button type="submit" size="lg" disabled={submit.isPending}>
              <Send aria-hidden />
              Review &amp; submit
            </Button>
          </div>
        </form>

        {/* ---- progress sidebar */}
        <aside aria-label="Your progress" className="min-w-0 lg:sticky lg:top-24">
          <div className="rounded-3xl border bg-white/75 p-5 backdrop-blur">
            <div className="mb-3 flex items-end justify-between">
              <p className="font-heading text-sm font-semibold">Your progress</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {progress.done} of {progress.total} required
              </p>
            </div>
            <div
              role="progressbar"
              aria-label="Intake form progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent}
              className="h-2 overflow-hidden rounded-full bg-primary/10"
            >
              <div
                className="h-full rounded-full bg-[linear-gradient(90deg,var(--brand-from),var(--brand-to))] transition-[width] duration-700 ease-out motion-reduce:transition-none"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <ol className="mt-4 space-y-1">
              {INTAKE_SECTIONS.map((s) => {
                const done = isSectionDone(s.id, values);
                return (
                  <li key={s.id}>
                    <a
                      href={`#intake-${s.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document
                          .getElementById(`intake-${s.id}`)
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm outline-none transition-colors hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                          done
                            ? "border-transparent bg-emerald-500 text-white"
                            : "border-input bg-white text-transparent",
                        )}
                      >
                        <Check className="size-3" />
                      </span>
                      <span className={cn(done ? "text-foreground" : "text-muted-foreground")}>
                        {s.label}
                      </span>
                      <span className="sr-only">
                        {done ? "(done)" : s.optional ? "(optional)" : "(to do)"}
                      </span>
                      {s.optional && (
                        <span className="ml-auto text-[0.65rem] text-muted-foreground uppercase">
                          opt.
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 border-t pt-3">
              <SaveStatus state={autosave.state} />
            </div>
          </div>
        </aside>
      </div>

      <Dialog
        open={confirming}
        onOpenChange={(o) => !o && !submit.isPending && setConfirming(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="size-4 text-primary" aria-hidden />
              Submit your intake form?
            </DialogTitle>
            <DialogDescription>
              Your care team will be able to see it right away. After you submit, the form is locked
              and you can&apos;t change your answers.
            </DialogDescription>
          </DialogHeader>
          <ErrorMessageBox message={error} />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirming(false)}
              disabled={submit.isPending}
            >
              Keep editing
            </Button>
            <Button onClick={confirmSubmit} disabled={submit.isPending}>
              {submit.isPending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <Send aria-hidden />
              )}
              Submit &amp; lock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Form>
  );
}
