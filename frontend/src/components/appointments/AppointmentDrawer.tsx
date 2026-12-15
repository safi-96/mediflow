"use client";

import {
  Building2,
  CalendarClock,
  ExternalLink,
  Sparkles,
  MessageSquareText,
  Phone,
  Mail,
} from "lucide-react";
import Link from "next/link";
import { ErrorState } from "@/components/common/ErrorState";
import { GradientAvatar } from "@/components/ui-extras";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatApptDayLong, formatApptRange, providerName } from "@/lib/appointments/format";
import { useAuth } from "@/lib/auth";
import { useAppointment, useDirectory, useIntake, usePatient } from "@/lib/hooks";
import {
  ageFromBirthDate,
  formatBirthDate,
  GENDER_LABELS,
  patientEmail,
  patientFullName,
  patientInitials,
  patientMrn,
  patientPhone,
} from "@/lib/patients/format";
import { AppointmentActions } from "./AppointmentActions";
import { DateTile } from "./AppointmentCard";
import { AppointmentStatusBadge } from "./AppointmentStatusBadge";
import { PatientStatusBadge } from "@/components/patients/PatientStatusBadge";
import { IntakeStatusChip } from "@/components/intake/IntakeStatusChip";

/** Side drawer with the patient summary and every action allowed for the current role. */
export function AppointmentDrawer({
  appointmentId,
  onClose,
}: {
  appointmentId: string | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!appointmentId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto data-[side=right]:sm:max-w-md">
        {appointmentId && <DrawerBody id={appointmentId} />}
      </SheetContent>
    </Sheet>
  );
}

function DrawerBody({ id }: { id: string }) {
  const { role } = useAuth();
  const appt = useAppointment(id);
  const dir = useDirectory();
  const patient = usePatient(appt.data?.patientId);
  // Providers only get submitted forms back, so "no form" reads as "not submitted yet".
  const intake = useIntake(role === "provider" ? appt.data?.patientId : undefined, id);

  if (appt.isError)
    return (
      <div className="p-4">
        <SheetTitle className="sr-only">Appointment</SheetTitle>
        <ErrorState error={appt.error} onRetry={() => appt.refetch()} />
      </div>
    );
  if (!appt.data)
    return (
      <div className="space-y-4 p-4" aria-busy="true">
        <SheetTitle className="sr-only">Loading appointment</SheetTitle>
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );

  const a = appt.data;
  const provider = dir.providerById.get(a.providerId);
  const facility = dir.facilityById.get(a.facilityId);
  const p = patient.data;

  return (
    <>
      <SheetHeader className="gap-3 border-b bg-gradient-to-b from-primary/5 to-transparent p-5 pr-12">
        <div className="flex items-center gap-3">
          <DateTile iso={a.start} />
          <div className="min-w-0">
            <SheetTitle className="font-heading text-lg">{formatApptDayLong(a.start)}</SheetTitle>
            <SheetDescription>{formatApptRange(a)}</SheetDescription>
          </div>
        </div>
        <div>
          <AppointmentStatusBadge status={a.status} />
        </div>
      </SheetHeader>

      <div className="space-y-5 px-5 pb-6">
        <section aria-labelledby="drawer-patient" className="space-y-3">
          <h3
            id="drawer-patient"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Patient summary
          </h3>
          {!p ? (
            <Skeleton className="h-28 w-full rounded-2xl" />
          ) : (
            <div className="space-y-3 rounded-2xl border bg-white/70 p-4">
              <div className="flex items-center gap-3">
                <GradientAvatar name={patientFullName(p)} initials={patientInitials(p)} size="lg" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{patientFullName(p)}</p>
                  <p className="text-sm text-muted-foreground">
                    {p.birthDate ? `${ageFromBirthDate(p.birthDate)} yrs · ` : ""}
                    {GENDER_LABELS[p.gender]} · {patientMrn(p)}
                  </p>
                </div>
              </div>
              <dl className="grid gap-2 text-sm">
                <Line
                  icon={CalendarClock}
                  label="Date of birth"
                  value={formatBirthDate(p.birthDate)}
                />
                <Line icon={Phone} label="Phone" value={patientPhone(p)} />
                <Line icon={Mail} label="Email" value={patientEmail(p)} />
              </dl>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <PatientStatusBadge status={p.status} />
                {(role === "receptionist" || role === "provider") && (
                  <Link
                    href={`${role === "provider" ? "/provider/patients" : "/reception/patients"}/${p.id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    Open patient record
                    <ExternalLink className="size-3.5" aria-hidden />
                  </Link>
                )}
                {role === "provider" && (
                  <Link
                    href={`/provider/patients/${p.id}?tab=ai`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    AI summary &amp; note
                    <Sparkles className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="drawer-visit" className="space-y-3">
          <h3
            id="drawer-visit"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Visit
          </h3>
          <dl className="space-y-3 rounded-2xl border bg-white/70 p-4 text-sm">
            <Line icon={MessageSquareText} label="Reason" value={a.reason || "Not given"} />
            <Line
              icon={CalendarClock}
              label="Provider"
              value={`${providerName(provider)} · ${provider?.specialty ?? ""}`}
            />
            <Line icon={Building2} label="Location" value={facility?.name} />
            {a.cancelReason && (
              <Line icon={MessageSquareText} label="Cancellation reason" value={a.cancelReason} />
            )}
          </dl>
        </section>

        {role === "provider" && (
          <section aria-labelledby="drawer-intake" className="space-y-3">
            <h3
              id="drawer-intake"
              className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              Intake form
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-white/70 p-4">
              {intake.isLoading ? (
                <Skeleton className="h-6 w-40" />
              ) : (
                <IntakeStatusChip status={intake.data?.status} />
              )}
              {intake.data?.status === "submitted" && (
                <Link
                  href={`/provider/patients/${a.patientId}?tab=intake`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  View intake
                  <ExternalLink className="size-3.5" aria-hidden />
                </Link>
              )}
            </div>
          </section>
        )}

        <section aria-labelledby="drawer-actions" className="space-y-3">
          <h3
            id="drawer-actions"
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Actions
          </h3>
          <AppointmentActions appointment={a} />
          {!["requested", "booked", "checked_in"].includes(a.status) && (
            <p className="text-sm text-muted-foreground">
              This appointment is closed, so there&apos;s nothing more to do.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Line({ icon: Icon, label, value }: { icon: typeof Phone; label: string; value?: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="break-words">
          {value || <span className="text-muted-foreground">Not provided</span>}
        </dd>
      </div>
    </div>
  );
}
