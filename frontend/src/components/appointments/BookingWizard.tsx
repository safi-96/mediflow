"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  Check,
  ClipboardList,
  Loader2,
  MapPin,
  Pencil,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ErrorState, errorMessage } from "@/components/common/ErrorState";
import { ErrorMessageBox } from "@/components/common/ErrorMessageBox";
import { Stepper } from "@/components/common/Stepper";
import { GradientAvatar, IconTile, Spotlight } from "@/components/ui-extras";
import { buttonVariants, Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  formatApptDayLong,
  formatApptRange,
  providerInitials,
  providerName,
} from "@/lib/appointments/format";
import { buildIcs, downloadIcs } from "@/lib/appointments/ics";
import { DAY_SHORT, WEEK_ORDER } from "@/lib/appointments/slots";
import { useCreateAppointment, useDirectory, usePatient } from "@/lib/hooks";
import { formatAddress, patientFullName } from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import type { Appointment, Provider } from "@/types";
import { PatientPicker } from "./PatientPicker";
import { SlotPicker, type PickedSlot } from "./SlotPicker";

const REASON_IDEAS = [
  "Annual check-up",
  "Follow-up visit",
  "New symptoms",
  "Prescription refill",
  "Review test results",
];
const REASON_MAX = 300;

const STEP_PATIENT = { key: "patient", label: "Patient" };
const STEPS = [
  { key: "facility", label: "Location" },
  { key: "provider", label: "Provider" },
  { key: "time", label: "Date & time" },
  { key: "reason", label: "Reason" },
  { key: "confirm", label: "Confirm" },
];

/** "Mon–Fri" style summary of a provider's working days. */
function workingDays(p: Provider): string {
  const days = WEEK_ORDER.filter((d) => p.weeklyAvailability.some((w) => w.dayOfWeek === d));
  if (days.length === 0) return "No hours set";
  const runs: string[] = [];
  let i = 0;
  while (i < days.length) {
    let j = i;
    while (
      j + 1 < days.length &&
      WEEK_ORDER.indexOf(days[j + 1]) === WEEK_ORDER.indexOf(days[j]) + 1
    )
      j++;
    runs.push(j > i ? `${DAY_SHORT[days[i]]}–${DAY_SHORT[days[j]]}` : DAY_SHORT[days[i]]);
    i = j + 1;
  }
  return runs.join(", ");
}

/**
 * Booking wizard shared by patients (`mode="patient"`, books for themselves) and front-desk staff
 * (`mode="reception"`, starts with a patient search). Facility -> provider -> date & time ->
 * reason -> confirm -> success.
 */
export function BookingWizard({
  mode,
  patientId: initialPatientId,
  listHref,
}: {
  mode: "patient" | "reception";
  /** Patient to book for. Required in patient mode; optional pre-selection in reception mode. */
  patientId?: string;
  /** Where "View appointments" goes after booking. */
  listHref: string;
}) {
  const steps = useMemo(() => (mode === "reception" ? [STEP_PATIENT, ...STEPS] : STEPS), [mode]);
  const offset = mode === "reception" ? 1 : 0;

  const [step, setStep] = useState(0);
  const [patientId, setPatientId] = useState<string | undefined>(initialPatientId);
  const [facilityId, setFacilityId] = useState<string>();
  const [specialty, setSpecialty] = useState<string>("all");
  const [providerId, setProviderId] = useState<string>();
  const [date, setDate] = useState<string>();
  const [slot, setSlot] = useState<PickedSlot | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const [error, setError] = useState<string>();
  const [booked, setBooked] = useState<Appointment>();

  const dir = useDirectory();
  const patient = usePatient(patientId);
  const create = useCreateAppointment();

  const facility = facilityId ? dir.facilityById.get(facilityId) : undefined;
  const provider = providerId ? dir.providerById.get(providerId) : undefined;
  const facilityProviders = dir.providers.filter((p) => p.active && p.facilityId === facilityId);
  const specialties = [...new Set(facilityProviders.map((p) => p.specialty))].sort();
  const shownProviders = facilityProviders.filter(
    (p) => specialty === "all" || p.specialty === specialty,
  );

  const key = steps[step].key;
  const canContinue =
    (key === "patient" && !!patientId) ||
    (key === "facility" && !!facilityId) ||
    (key === "provider" && !!providerId) ||
    (key === "time" && !!slot) ||
    key === "reason" ||
    key === "confirm";

  function go(delta: number) {
    setError(undefined);
    if (delta > 0 && key === "reason") {
      if (reason.trim().length < 3) {
        setReasonError("Tell us briefly why you're coming in (at least 3 characters).");
        return;
      }
      setReasonError(undefined);
    }
    setStep((s) => Math.min(steps.length - 1, Math.max(0, s + delta)));
  }

  async function confirm() {
    if (!patientId || !providerId || !facilityId || !slot) return;
    setError(undefined);
    try {
      const appt = await create.mutateAsync({
        patientId,
        providerId,
        facilityId,
        start: slot.start,
        end: slot.end,
        reason: reason.trim(),
      });
      setBooked(appt);
      toast.success("Appointment booked");
    } catch (e) {
      setError(errorMessage(e));
      // Most likely someone took the slot first: send them back to pick another one.
      setSlot(null);
      setStep(steps.findIndex((s) => s.key === "time"));
    }
  }

  function reset() {
    setStep(0);
    setBooked(undefined);
    setFacilityId(undefined);
    setProviderId(undefined);
    setSpecialty("all");
    setDate(undefined);
    setSlot(null);
    setReason("");
    setError(undefined);
    if (mode === "reception") setPatientId(initialPatientId);
  }

  if (dir.isLoading)
    return (
      <Card className="p-6" aria-busy="true">
        <Skeleton className="mb-6 h-8 w-full" />
        <Skeleton className="h-64 w-full" />
      </Card>
    );
  if (dir.isError) return <ErrorState error={dir.error} onRetry={() => dir.refetch()} />;

  // ------------------------------------------------------------------ success screen
  if (booked) {
    const f = dir.facilityById.get(booked.facilityId);
    const p = dir.providerById.get(booked.providerId);
    return (
      <Card className="relative overflow-hidden p-8 text-center sm:p-10">
        <div aria-hidden className="bg-aurora absolute inset-0 opacity-[0.07]" />
        <div className="relative mx-auto flex max-w-md flex-col items-center gap-4">
          <span className="animate-in zoom-in-50 flex size-20 items-center justify-center rounded-full bg-brand text-white shadow-[0_0_0_10px_oklch(0.64_0.13_200/0.15),0_20px_40px_-12px_oklch(0.45_0.14_240/0.7)] duration-500">
            <Check className="size-10" strokeWidth={3} aria-hidden />
          </span>
          <div role="status">
            <h2 className="font-heading text-2xl font-semibold">You&apos;re booked!</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "reception" && patient.data
                ? `${patientFullName(patient.data)}'s appointment is confirmed. Everyone involved has been notified.`
                : "Your appointment is confirmed. We've added a notification to your bell."}
            </p>
          </div>
          <dl className="w-full space-y-2 rounded-2xl border bg-white/70 p-4 text-left text-sm">
            <Row
              label="When"
              value={`${formatApptDayLong(booked.start)}, ${formatApptRange(booked)}`}
            />
            <Row label="With" value={`${providerName(p)} · ${p?.specialty ?? ""}`} />
            <Row label="Where" value={f ? `${f.name}` : "—"} />
            <Row label="Reason" value={booked.reason} />
          </dl>
          {mode === "patient" && (
            <Link
              href={`/portal/intake?appointmentId=${booked.id}`}
              className="group flex w-full items-center gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-3.5 text-left transition-colors hover:bg-primary/10"
            >
              <ClipboardList className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium">Save time at your visit</span>
                <span className="text-muted-foreground">Fill out your intake form now.</span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          )}
          <div className="flex w-full flex-wrap justify-center gap-2 pt-1">
            <Link href={listHref} className={buttonVariants()}>
              <CalendarCheck aria-hidden />
              View appointments
            </Link>
            <Button
              variant="outline"
              onClick={() =>
                downloadIcs(
                  "appointment.ics",
                  buildIcs({
                    id: booked.id,
                    start: booked.start,
                    end: booked.end,
                    title: `Appointment with ${providerName(p)}`,
                    location: f ? `${f.name}, ${formatAddress(f.address)}` : undefined,
                    description: booked.reason,
                  }),
                )
              }
            >
              <CalendarPlus aria-hidden />
              Add to calendar
            </Button>
            <Button variant="ghost" onClick={reset}>
              Book another
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  // ------------------------------------------------------------------ wizard
  return (
    <Card className="gap-0 p-0">
      <div className="space-y-5 border-b p-5 sm:p-6">
        <Stepper steps={steps} current={step} />
      </div>

      <div className="p-5 sm:p-6">
        <div
          key={step}
          className="animate-in fade-in-0 slide-in-from-right-4 duration-500 fill-mode-both"
        >
          <StepHeading
            title={
              {
                patient: "Who is this appointment for?",
                facility: "Where would you like to be seen?",
                provider: "Choose a provider",
                time: "Pick a date and time",
                reason: "What's the visit about?",
                confirm: "Review and confirm",
              }[key]!
            }
            hint={
              {
                patient: "Search for an active patient.",
                facility: "Pick the clinic that's most convenient.",
                provider: "Filter by specialty, then choose who you'd like to see.",
                time: "Taken times are crossed out.",
                reason: "A short note helps your provider prepare.",
                confirm: "Check the details, then confirm your booking.",
              }[key]!
            }
          />
          <ErrorMessageBox message={error} />

          {key === "patient" && (
            <div className="space-y-4">
              {patientId && patient.data && (
                <p
                  role="status"
                  className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-sm"
                >
                  <Check className="size-4 text-primary" aria-hidden />
                  Booking for <strong>{patientFullName(patient.data)}</strong>
                </p>
              )}
              <PatientPicker value={patientId} onChange={(id) => setPatientId(id)} />
            </div>
          )}

          {key === "facility" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {dir.facilities
                .filter((f) => f.active)
                .map((f) => {
                  const n = dir.providers.filter((p) => p.active && p.facilityId === f.id).length;
                  const selected = f.id === facilityId;
                  return (
                    <Spotlight
                      key={f.id}
                      className={cn(
                        "group/tile lift rounded-2xl border bg-white/75",
                        selected && "border-primary ring-2 ring-primary/30",
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (f.id !== facilityId) {
                            setFacilityId(f.id);
                            setProviderId(undefined);
                            setSpecialty("all");
                            setDate(undefined);
                            setSlot(null);
                          }
                        }}
                        className="flex w-full items-start gap-3 rounded-2xl p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <IconTile icon={MapPin} tone={selected ? "teal" : "indigo"} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{f.name}</span>
                          <span className="block text-sm text-muted-foreground">
                            {formatAddress(f.address)}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {n} provider{n === 1 ? "" : "s"} available
                          </span>
                        </span>
                        {selected && (
                          <span className="flex size-6 items-center justify-center rounded-full bg-brand text-white">
                            <Check className="size-4" aria-hidden />
                            <span className="sr-only">Selected</span>
                          </span>
                        )}
                      </button>
                    </Spotlight>
                  );
                })}
            </div>
          )}

          {key === "provider" && (
            <div className="space-y-4">
              {specialties.length > 1 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by specialty">
                  {["all", ...specialties].map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={specialty === s}
                      onClick={() => setSpecialty(s)}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        specialty === s
                          ? "border-transparent bg-brand text-white shadow-md"
                          : "bg-white/70 hover:border-primary/50",
                      )}
                    >
                      {s === "all" ? "All specialties" : s}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {shownProviders.map((p) => {
                  const selected = p.id === providerId;
                  return (
                    <Spotlight
                      key={p.id}
                      className={cn(
                        "lift rounded-2xl border bg-white/75",
                        selected && "border-primary ring-2 ring-primary/30",
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (p.id !== providerId) {
                            setProviderId(p.id);
                            setDate(undefined);
                            setSlot(null);
                          }
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <GradientAvatar
                          name={providerName(p)}
                          initials={providerInitials(p)}
                          size="lg"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{providerName(p)}</span>
                          <span className="block text-sm text-muted-foreground">{p.specialty}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {workingDays(p)} · {p.appointmentDurationMin}-min visits
                          </span>
                        </span>
                        {selected && (
                          <span className="flex size-6 items-center justify-center rounded-full bg-brand text-white">
                            <Check className="size-4" aria-hidden />
                            <span className="sr-only">Selected</span>
                          </span>
                        )}
                      </button>
                    </Spotlight>
                  );
                })}
              </div>
              {shownProviders.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No providers match that specialty at this location.
                </p>
              )}
            </div>
          )}

          {key === "time" && provider && (
            <SlotPicker
              provider={provider}
              date={date}
              onDateChange={setDate}
              value={slot}
              onChange={setSlot}
            />
          )}

          {key === "reason" && (
            <div className="space-y-3">
              <label htmlFor="visit-reason" className="text-sm font-medium">
                Reason for visit
              </label>
              <Textarea
                id="visit-reason"
                value={reason}
                maxLength={REASON_MAX}
                rows={4}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError(undefined);
                }}
                aria-invalid={!!reasonError}
                aria-describedby="reason-help"
                placeholder="e.g. Headache for three days, follow-up on blood pressure…"
                className="rounded-xl bg-white/80 p-3"
              />
              <div id="reason-help" className="flex items-start justify-between gap-3 text-xs">
                <span
                  className={reasonError ? "font-medium text-destructive" : "text-muted-foreground"}
                >
                  {reasonError ?? "Don't include real personal health information. This is a demo."}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {reason.length}/{REASON_MAX}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {REASON_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => {
                      setReason(idea);
                      setReasonError(undefined);
                    }}
                    className="rounded-full border bg-white/70 px-3 py-1 text-xs font-medium transition-all outline-none hover:-translate-y-0.5 hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          )}

          {key === "confirm" && provider && facility && slot && (
            <dl className="divide-y rounded-2xl border bg-white/70 text-sm">
              {mode === "reception" && (
                <ReviewRow
                  label="Patient"
                  value={patient.data ? patientFullName(patient.data) : "…"}
                  onEdit={() => setStep(0)}
                />
              )}
              <ReviewRow
                label="Location"
                value={`${facility.name} — ${formatAddress(facility.address)}`}
                onEdit={() => setStep(offset)}
              />
              <ReviewRow
                label="Provider"
                value={`${providerName(provider)} · ${provider.specialty}`}
                onEdit={() => setStep(offset + 1)}
              />
              <ReviewRow
                label="When"
                value={`${formatApptDayLong(slot.start)}, ${formatApptRange(slot)}`}
                onEdit={() => setStep(offset + 2)}
              />
              <ReviewRow label="Reason" value={reason.trim()} onEdit={() => setStep(offset + 3)} />
            </dl>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 p-4 sm:px-6">
        <Button
          type="button"
          variant="ghost"
          onClick={() => go(-1)}
          disabled={step === 0 || create.isPending}
          className={cn(step === 0 && "invisible")}
        >
          <ArrowLeft aria-hidden />
          Back
        </Button>
        {key === "confirm" ? (
          <Button onClick={confirm} disabled={create.isPending} size="lg">
            {create.isPending ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Stethoscope aria-hidden />
            )}
            Confirm appointment
          </Button>
        ) : (
          <Button onClick={() => go(1)} disabled={!canContinue}>
            Continue
            <ArrowRight aria-hidden />
          </Button>
        )}
      </div>
    </Card>
  );
}

function StepHeading({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-16 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 font-medium">{value}</dd>
    </div>
  );
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-start gap-3 p-3.5">
      <dt className="w-20 shrink-0 pt-0.5 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 font-medium break-words">{value}</dd>
      <Button type="button" variant="ghost" size="xs" onClick={onEdit}>
        <Pencil aria-hidden />
        <span>
          Edit<span className="sr-only"> {label.toLowerCase()}</span>
        </span>
      </Button>
    </div>
  );
}
