"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { ErrorMessageBox } from "@/components/common/ErrorMessageBox";
import { errorMessage } from "@/components/common/ErrorState";
import {
  CONTACT_FIELDS,
  DemographicsFormSchema,
  GENDER_OPTIONS,
  PERSONAL_FIELDS,
  formValuesToPatch,
  patientToFormValues,
  type DemographicsFormInput,
  type DemographicsFormValues,
} from "@/lib/patients/demographics";
import { formatBirthDate } from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import type { Patient, PatientUpdate } from "@/types";
import { ContactFields, PersonalFields } from "./DemographicsFields";
import { DetailsList } from "./DetailsList";

interface BaseProps {
  /** Existing patient to pre-fill (omit when registering someone new). */
  patient?: Patient | null;
  /** Called with the validated values. In the wizard this is the final "Save and finish". */
  onSubmit: (values: DemographicsFormValues) => Promise<unknown>;
  onCancel?: () => void;
}

interface WizardProps extends BaseProps {
  variant: "wizard";
  /** Save-as-you-go: called after each step validates, with only that step's fields. */
  onSaveStep: (patch: PatientUpdate) => Promise<unknown>;
  finishLabel?: string;
}

interface FullProps extends BaseProps {
  variant: "full";
  submitLabel?: string;
}

export type PatientDemographicsFormProps = WizardProps | FullProps;

const STEPS = [
  { key: "personal", label: "Personal", title: "About you" },
  { key: "contact", label: "Contact", title: "How to reach you" },
  { key: "review", label: "Review", title: "Check your details" },
] as const;

/**
 * Reusable demographics form (React Hook Form + Zod).
 * - `variant="wizard"`: 3 steps (personal -> contact -> review) with a progress indicator; each
 *   step is saved as soon as it validates, so nothing is lost if the person leaves.
 * - `variant="full"`: every field on one page, used for editing and for staff registration.
 */
export function PatientDemographicsForm(props: PatientDemographicsFormProps) {
  const { patient, onSubmit, onCancel } = props;
  const form = useForm<DemographicsFormInput, unknown, DemographicsFormValues>({
    resolver: zodResolver(DemographicsFormSchema),
    defaultValues: patientToFormValues(patient),
    // Wizard: validate a field once it has been left. Single page: validate on submit, then live,
    // so a blur on the autofocused field cannot race the submit validation and hide other errors.
    mode: props.variant === "wizard" ? "onTouched" : "onSubmit",
    reValidateMode: "onChange",
  });
  const [step, setStep] = useState(() => (props.variant === "wizard" ? firstOpenStep(patient) : 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    setBusy(true);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(errorMessage(e, "We couldn't save your details. Please try again."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  // ------------------------------------------------------------ full (single page)
  if (props.variant === "full") {
    return (
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((v) => run(() => onSubmit(v)))}
          className="space-y-8"
          noValidate
        >
          <ErrorMessageBox message={error} />
          <section className="space-y-4" aria-labelledby="demo-personal">
            <h3 id="demo-personal" className="text-base font-semibold">
              Personal
            </h3>
            <PersonalFields />
          </section>
          <section className="space-y-4" aria-labelledby="demo-contact">
            <h3 id="demo-contact" className="text-base font-semibold">
              Contact
            </h3>
            <ContactFields />
          </section>
          <div className="flex flex-wrap justify-end gap-2">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              {props.submitLabel ?? "Save changes"}
            </Button>
          </div>
        </form>
      </Form>
    );
  }

  // ------------------------------------------------------------ wizard
  const last = STEPS.length - 1;
  const { onSaveStep, finishLabel } = props;

  async function next() {
    const fields = step === 0 ? PERSONAL_FIELDS : CONTACT_FIELDS;
    const ok = await form.trigger([...fields]);
    if (!ok) return;
    const values = form.getValues();
    const picked = Object.fromEntries(fields.map((f) => [f, values[f]])) as Partial<typeof values>;
    const saved = await run(() => onSaveStep(formValuesToPatch(picked, patient)));
    if (saved) setStep((s) => s + 1);
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((v) => run(() => onSubmit(v)))}
        className="space-y-6"
        noValidate
      >
        <WizardProgress current={step} />
        <div>
          <h2 className="font-heading text-xl font-semibold">{STEPS[step].title}</h2>
          <p className="text-sm text-muted-foreground">
            Step {step + 1} of {STEPS.length}.{" "}
            {step < last ? "Your answers are saved when you continue." : "Everything look right?"}
          </p>
        </div>
        <ErrorMessageBox message={error} />

        {/* re-keyed per step so each one slides in */}
        <div
          key={step}
          className="animate-in fade-in-0 slide-in-from-right-4 duration-500 fill-mode-both"
        >
          {step === 0 && <PersonalFields />}
          {step === 1 && <ContactFields />}
          {step === 2 && <ReviewStep values={form.getValues()} />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => (step === 0 ? onCancel?.() : setStep((s) => s - 1))}
            disabled={busy || (step === 0 && !onCancel)}
            className={cn(step === 0 && !onCancel && "invisible")}
          >
            <ArrowLeft aria-hidden />
            {step === 0 ? "Cancel" : "Back"}
          </Button>
          {step < last ? (
            <Button type="button" onClick={next} disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              Save and continue
              {!busy && <ArrowRight aria-hidden />}
            </Button>
          ) : (
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
              {finishLabel ?? "Finish"}
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}

/** Resume where the person left off: skip steps whose data is already saved. */
function firstOpenStep(patient?: Patient | null): number {
  if (!patient) return 0;
  const personalDone = !!patient.birthDate && patient.gender !== "unknown";
  const contactDone = patient.telecom.some((t) => t.system === "phone");
  if (personalDone && contactDone) return 2;
  return personalDone ? 1 : 0;
}

function WizardProgress({ current }: { current: number }) {
  return (
    <nav aria-label="Progress">
      <ol className="flex items-center">
        {STEPS.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li
              key={s.key}
              aria-current={active ? "step" : undefined}
              className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    "transition-all duration-500",
                    done &&
                      "border-transparent bg-brand text-white shadow-[0_6px_16px_-6px_oklch(0.45_0.14_240/0.8)]",
                    active &&
                      "border-primary bg-white text-primary shadow-[0_0_0_4px_oklch(0.64_0.13_200/0.2)]",
                    !done && !active && "bg-white/60 text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span
                  className={cn(
                    "text-sm font-medium",
                    !active && !done && "text-muted-foreground",
                    !active && "hidden sm:inline",
                  )}
                >
                  {s.label}
                  <span className="sr-only">
                    {done ? " (done)" : active ? " (current step)" : ""}
                  </span>
                </span>
              </span>
              {i < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className="mx-3 h-0.5 flex-1 overflow-hidden rounded-full bg-border"
                >
                  <span
                    className="block h-full rounded-full bg-gradient-to-r from-[oklch(0.7_0.14_192)] to-[oklch(0.55_0.17_265)] transition-[width] duration-700 ease-out"
                    style={{ width: done ? "100%" : "0%" }}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function ReviewStep({ values }: { values: DemographicsFormInput }) {
  const gender = GENDER_OPTIONS.find((g) => g.value === values.gender)?.label;
  const address = [
    values.addressLine,
    [values.city, [values.state, values.postalCode].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");
  const emergency = values.emergencyName
    ? `${values.emergencyName} (${values.emergencyRelationship}), ${values.emergencyPhone}`
    : "";
  return (
    <div className="space-y-5 rounded-lg border bg-muted/30 p-4">
      <div>
        <h3 className="mb-3 text-sm font-semibold">Personal</h3>
        <DetailsList
          rows={[
            { label: "Name", value: `${values.givenName} ${values.familyName}`.trim() },
            { label: "Date of birth", value: formatBirthDate(values.birthDate) },
            { label: "Sex", value: gender },
            { label: "Preferred language", value: values.preferredLanguage },
          ]}
        />
      </div>
      <div>
        <h3 className="mb-3 text-sm font-semibold">Contact</h3>
        <DetailsList
          rows={[
            { label: "Phone", value: values.phone },
            { label: "Email", value: values.email },
            { label: "Address", value: address },
            { label: "Emergency contact", value: emergency },
          ]}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Need to change something? Use Back. You can also edit everything later from your profile.
      </p>
    </div>
  );
}
