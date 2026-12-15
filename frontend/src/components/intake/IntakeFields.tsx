"use client";

import {
  Activity,
  Check,
  ClipboardCheck,
  HeartPulse,
  History,
  Pill,
  Plus,
  ShieldAlert,
  Stethoscope,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Controller, get, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ALCOHOL_LABELS,
  SEVERITY_SCALE_HINTS,
  SMOKING_LABELS,
  isSectionDone,
  type IntakeSectionId,
} from "@/lib/intake/intake";
import { cn } from "@/lib/utils";
import {
  AlcoholUseSchema,
  SeveritySchema,
  SmokingStatusSchema,
  type AlcoholUse,
  type IntakeData,
  type SmokingStatus,
} from "@/types";

/** Error text for a field path, wired up with `aria-describedby` by the caller. */
function FieldError({ name }: { name: string }) {
  const {
    formState: { errors },
  } = useFormContext<IntakeData>();
  const err = get(errors, name) as { message?: string } | undefined;
  if (!err?.message) return null;
  return (
    <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm font-medium text-destructive">
      {err.message}
    </p>
  );
}
const useInvalid = (name: string) => {
  const {
    formState: { errors },
  } = useFormContext<IntakeData>();
  return !!get(errors, name);
};

export function Section({
  id,
  index,
  icon: Icon,
  title,
  hint,
  optional,
  done,
  children,
}: {
  id: IntakeSectionId;
  index: number;
  icon: LucideIcon;
  title: string;
  hint?: string;
  optional?: boolean;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={`intake-${id}`}
      aria-labelledby={`intake-${id}-title`}
      style={{ "--i": index } as React.CSSProperties}
      className="animate-fade-up scroll-mt-24 rounded-3xl border bg-white/75 p-5 shadow-[0_18px_40px_-28px_oklch(0.3_0.1_260/0.5)] backdrop-blur sm:p-6"
    >
      <header className="mb-4 flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-500",
            done
              ? "bg-[linear-gradient(135deg,oklch(0.72_0.16_165),oklch(0.62_0.14_190))] text-white shadow-md"
              : "bg-primary/10 text-primary",
          )}
        >
          {done ? <Check className="size-5" /> : <Icon className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`intake-${id}-title`} className="font-heading text-lg font-semibold">
            {title}
            {optional && (
              <span className="ml-2 align-middle text-xs font-normal text-muted-foreground">
                Optional
              </span>
            )}
          </h2>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function Field({
  id,
  label,
  children,
  error,
  className,
}: {
  id: string;
  label: string;
  children: ReactNode;
  error?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && <FieldError name={error} />}
    </div>
  );
}

const textareaClass = "min-h-24 rounded-xl bg-white/70 p-3";

/** Radio buttons drawn as cards. Real inputs underneath, so arrow keys and screen readers just work. */
function RadioCards<T extends string>({
  name,
  legend,
  value,
  onChange,
  options,
}: {
  name: string;
  legend: string;
  value: T | undefined;
  onChange: (v: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  const invalid = useInvalid(name);
  return (
    <fieldset aria-describedby={invalid ? `${name}-error` : undefined}>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex min-h-10 items-center gap-2 rounded-xl border bg-white/70 px-3 py-2 text-sm transition-all",
                "hover:border-primary/50 hover:bg-white peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
                "peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:font-medium peer-checked:shadow-sm",
                invalid && "border-destructive/60",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full border",
                  value === o.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-white",
                )}
              >
                {value === o.value && <Check className="size-3" />}
              </span>
              {o.label}
            </span>
          </label>
        ))}
      </div>
      <FieldError name={name} />
    </fieldset>
  );
}

// ------------------------------------------------------------------ the 7 sections
export function ReasonSection({ index }: { index: number }) {
  const { register, watch } = useFormContext<IntakeData>();
  const invalid = useInvalid("chiefComplaint");
  const value = watch("chiefComplaint");
  return (
    <Section
      id="reason"
      index={index}
      icon={Stethoscope}
      title="Reason for visit"
      hint="In your own words, what brings you in?"
      done={isSectionDone("reason", watch())}
    >
      <Field id="chiefComplaint" label="Chief complaint" error="chiefComplaint">
        <Textarea
          id="chiefComplaint"
          rows={3}
          maxLength={500}
          placeholder="e.g. A cough that won't go away, or a yearly check-up"
          aria-invalid={invalid}
          aria-describedby={invalid ? "chiefComplaint-error" : undefined}
          className={textareaClass}
          {...register("chiefComplaint")}
        />
        <p className="mt-1 text-right text-xs text-muted-foreground tabular-nums">
          {value.length}/500
        </p>
      </Field>
    </Section>
  );
}

export function SymptomsSection({ index }: { index: number }) {
  const { register, control, watch } = useFormContext<IntakeData>();
  return (
    <Section
      id="symptoms"
      index={index}
      icon={Activity}
      title="Symptoms"
      hint="Anything that helps your provider understand what you're feeling."
      optional
      done={isSectionDone("symptoms", watch())}
    >
      <div className="space-y-4">
        <Field id="symptom-desc" label="Describe your symptoms">
          <Textarea
            id="symptom-desc"
            rows={3}
            maxLength={2000}
            placeholder="What does it feel like? What makes it better or worse?"
            className={textareaClass}
            {...register("symptoms.description")}
          />
        </Field>
        <Field id="symptom-onset" label="When did it start?">
          <Input
            id="symptom-onset"
            maxLength={120}
            placeholder="e.g. About 2 weeks ago"
            {...register("symptoms.onset")}
          />
        </Field>
        <Controller
          control={control}
          name="symptoms.severity"
          render={({ field }) => (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">
                How severe is it right now?{" "}
                <span className="font-normal text-muted-foreground">
                  (0 none · 10 worst imaginable)
                </span>
              </legend>
              <div className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: 11 }, (_, n) => (
                  <label key={n} className="cursor-pointer">
                    <input
                      type="radio"
                      name="symptom-severity"
                      value={n}
                      checked={field.value === n}
                      onChange={() => field.onChange(n)}
                      className="peer sr-only"
                    />
                    <span
                      title={SEVERITY_SCALE_HINTS[n]}
                      className={cn(
                        "flex size-9 items-center justify-center rounded-xl border bg-white/70 text-sm tabular-nums transition-all",
                        "hover:-translate-y-0.5 hover:border-primary/50 peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
                        "peer-checked:scale-110 peer-checked:border-transparent peer-checked:bg-[linear-gradient(135deg,var(--brand-from),var(--brand-to))] peer-checked:font-semibold peer-checked:text-white peer-checked:shadow-md",
                      )}
                    >
                      {n}
                    </span>
                  </label>
                ))}
                {field.value !== undefined && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => field.onChange(undefined)}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </fieldset>
          )}
        />
      </div>
    </Section>
  );
}

export function MedicationsSection({ index }: { index: number }) {
  const {
    register,
    control,
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<IntakeData>();
  const { fields, append, remove } = useFieldArray({ control, name: "medications" });
  const none = watch("noMedications");
  const invalid = useInvalid("medications.root");
  return (
    <Section
      id="medications"
      index={index}
      icon={Pill}
      title="Current medications"
      hint="Include prescriptions, over-the-counter medicines and supplements."
      done={isSectionDone("medications", watch())}
    >
      <label className="mb-4 flex w-fit cursor-pointer items-center gap-2.5 text-sm font-medium">
        <Checkbox
          checked={none}
          onCheckedChange={(c) => {
            setValue("noMedications", c === true, { shouldDirty: true });
            clearErrors("medications");
          }}
        />
        I don&apos;t take any medications
      </label>
      {!none && (
        <div className="space-y-3">
          {fields.map((f, i) => (
            <div
              key={f.id}
              data-testid="medication-row"
              className="grid gap-2 rounded-2xl border bg-white/60 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto] sm:items-start"
            >
              <Field id={`med-name-${i}`} label="Medication" error={`medications.${i}.name`}>
                <Input
                  id={`med-name-${i}`}
                  maxLength={120}
                  placeholder="e.g. Metformin"
                  aria-invalid={!!get(errors, `medications.${i}.name`)}
                  {...register(`medications.${i}.name`)}
                />
              </Field>
              <Field id={`med-dose-${i}`} label="Dose">
                <Input
                  id={`med-dose-${i}`}
                  maxLength={60}
                  placeholder="500 mg"
                  {...register(`medications.${i}.dose`)}
                />
              </Field>
              <Field id={`med-freq-${i}`} label="How often">
                <Input
                  id={`med-freq-${i}`}
                  maxLength={60}
                  placeholder="Twice daily"
                  {...register(`medications.${i}.frequency`)}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove medication ${i + 1}`}
                className="mt-6 text-muted-foreground hover:text-destructive"
                onClick={() => remove(i)}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              append({ name: "", dose: "", frequency: "" });
              clearErrors("medications");
            }}
          >
            <Plus aria-hidden />
            Add medication
          </Button>
          {invalid && <FieldError name="medications.root" />}
        </div>
      )}
    </Section>
  );
}

const SEVERITY_ITEMS = SeveritySchema.options.map((s) => ({
  value: s,
  label: s.charAt(0).toUpperCase() + s.slice(1),
}));

export function AllergiesSection({ index }: { index: number }) {
  const { register, control, watch, setValue, clearErrors } = useFormContext<IntakeData>();
  const { fields, append, remove } = useFieldArray({ control, name: "allergies" });
  const none = watch("noKnownAllergies");
  return (
    <Section
      id="allergies"
      index={index}
      icon={ShieldAlert}
      title="Allergies"
      hint="Medicines, foods, latex, anything that has caused a reaction."
      done={isSectionDone("allergies", watch())}
    >
      <label className="mb-4 flex w-fit cursor-pointer items-center gap-2.5 text-sm font-medium">
        <Checkbox
          checked={none}
          onCheckedChange={(c) => {
            setValue("noKnownAllergies", c === true, { shouldDirty: true });
            clearErrors("allergies");
          }}
        />
        I have no known allergies
      </label>
      {!none && (
        <div className="space-y-3">
          {fields.map((f, i) => (
            <div
              key={f.id}
              data-testid="allergy-row"
              className="grid gap-2 rounded-2xl border bg-white/60 p-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-start"
            >
              <Field id={`al-sub-${i}`} label="Allergic to" error={`allergies.${i}.substance`}>
                <Input
                  id={`al-sub-${i}`}
                  maxLength={120}
                  placeholder="e.g. Penicillin"
                  {...register(`allergies.${i}.substance`)}
                />
              </Field>
              <Field id={`al-react-${i}`} label="Reaction">
                <Input
                  id={`al-react-${i}`}
                  maxLength={120}
                  placeholder="e.g. Hives"
                  {...register(`allergies.${i}.reaction`)}
                />
              </Field>
              <Controller
                control={control}
                name={`allergies.${i}.severity`}
                render={({ field }) => (
                  <div>
                    <span id={`al-sev-label-${i}`} className="mb-1.5 block text-sm font-medium">
                      Severity
                    </span>
                    <Select
                      items={SEVERITY_ITEMS}
                      value={field.value ?? null}
                      onValueChange={(v) => field.onChange(v ?? undefined)}
                    >
                      <SelectTrigger className="w-full" aria-labelledby={`al-sev-label-${i}`}>
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent>
                        {SEVERITY_ITEMS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove allergy ${i + 1}`}
                className="mt-6 text-muted-foreground hover:text-destructive"
                onClick={() => remove(i)}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              append({ substance: "", reaction: "" });
              clearErrors("allergies");
            }}
          >
            <Plus aria-hidden />
            Add allergy
          </Button>
          <FieldError name="allergies.root" />
        </div>
      )}
    </Section>
  );
}

export function HistorySection({ index }: { index: number }) {
  const { register, watch } = useFormContext<IntakeData>();
  return (
    <Section
      id="history"
      index={index}
      icon={History}
      title="Medical history"
      hint="Past conditions, operations and illnesses that run in your family."
      optional
      done={isSectionDone("history", watch())}
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <Field id="hx-medical" label="Past medical history">
          <Textarea
            id="hx-medical"
            rows={4}
            maxLength={2000}
            placeholder="e.g. Asthma, high blood pressure"
            className={textareaClass}
            {...register("history.medical")}
          />
        </Field>
        <Field id="hx-surgical" label="Past surgical history">
          <Textarea
            id="hx-surgical"
            rows={4}
            maxLength={2000}
            placeholder="e.g. Appendectomy, 2015"
            className={textareaClass}
            {...register("history.surgical")}
          />
        </Field>
        <Field id="hx-family" label="Family history">
          <Textarea
            id="hx-family"
            rows={4}
            maxLength={2000}
            placeholder="e.g. Father: heart disease"
            className={textareaClass}
            {...register("history.family")}
          />
        </Field>
      </div>
    </Section>
  );
}

const SMOKING_OPTIONS = SmokingStatusSchema.options.map((v) => ({
  value: v,
  label: SMOKING_LABELS[v],
}));
const ALCOHOL_OPTIONS = AlcoholUseSchema.options.map((v) => ({
  value: v,
  label: ALCOHOL_LABELS[v],
}));

export function SocialSection({ index }: { index: number }) {
  const { register, control, watch } = useFormContext<IntakeData>();
  return (
    <Section
      id="social"
      index={index}
      icon={HeartPulse}
      title="Lifestyle"
      hint="Smoking and alcohol use. This is private and only used for your care."
      done={isSectionDone("social", watch())}
    >
      <div className="space-y-5">
        <Controller
          control={control}
          name="social.smoking"
          render={({ field }) => (
            <RadioCards<SmokingStatus>
              name="social.smoking"
              legend="Smoking"
              value={field.value}
              onChange={field.onChange}
              options={SMOKING_OPTIONS}
            />
          )}
        />
        <Controller
          control={control}
          name="social.alcohol"
          render={({ field }) => (
            <RadioCards<AlcoholUse>
              name="social.alcohol"
              legend="Alcohol"
              value={field.value}
              onChange={field.onChange}
              options={ALCOHOL_OPTIONS}
            />
          )}
        />
        <Field id="social-notes" label="Anything else we should know? (optional)">
          <Input
            id="social-notes"
            maxLength={500}
            placeholder="e.g. Quit smoking in 2022"
            {...register("social.notes")}
          />
        </Field>
      </div>
    </Section>
  );
}

export function ConsentSection({ index }: { index: number }) {
  const { watch, setValue, clearErrors } = useFormContext<IntakeData>();
  const invalid = useInvalid("consent");
  return (
    <Section
      id="consent"
      index={index}
      icon={ClipboardCheck}
      title="Consent"
      hint="Once you submit, this form is locked and shared with your care team."
      done={isSectionDone("consent", watch())}
    >
      <label
        className={cn(
          "flex cursor-pointer items-start gap-3 rounded-2xl border bg-white/60 p-4 text-sm transition-colors hover:bg-white",
          invalid && "border-destructive/60 bg-destructive/5",
        )}
      >
        <Checkbox
          className="mt-0.5"
          checked={watch("consent")}
          aria-invalid={invalid}
          aria-describedby={invalid ? "consent-error" : undefined}
          onCheckedChange={(c) => {
            setValue("consent", c === true, { shouldDirty: true });
            clearErrors("consent");
          }}
        />
        <span>
          I confirm the information above is accurate to the best of my knowledge, and I agree that
          my care team may use it to look after me.
          <span className="mt-1 block text-xs text-muted-foreground">
            Demo: please use made-up information only.
          </span>
        </span>
      </label>
      <FieldError name="consent" />
    </Section>
  );
}
