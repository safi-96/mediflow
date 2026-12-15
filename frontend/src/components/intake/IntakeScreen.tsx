"use client";

import { format, parseISO } from "date-fns";
import { CalendarCheck, CheckCircle2, ClipboardList, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { isUpcoming, providerName } from "@/lib/appointments/format";
import { useAuth } from "@/lib/auth";
import { useAppointments, useDirectory, useIntake, useIntakes } from "@/lib/hooks";
import { prefillFrom } from "@/lib/intake/intake";
import { cn } from "@/lib/utils";
import { IntakeFormView } from "./IntakeFormView";
import { IntakeStatusChip } from "./IntakeStatusChip";
import { IntakeSummary } from "./IntakeSummary";

const GENERAL = "general";

/** `/portal/intake[?appointmentId=…]`: fill in (or review) the intake form for a visit. */
export function IntakeScreen() {
  const { user } = useAuth();
  const patientId = user?.patientId;
  const router = useRouter();
  const params = useSearchParams();
  const appointmentId = params.get("appointmentId") ?? undefined;

  const dir = useDirectory();
  const appts = useAppointments({ patientId });
  const forms = useIntakes(patientId);
  const current = useIntake(patientId, appointmentId);

  const upcoming = (appts.data ?? [])
    .filter((a) => isUpcoming(a))
    .sort((a, b) => a.start.localeCompare(b.start));
  const linked = appointmentId ? appts.data?.find((a) => a.id === appointmentId) : undefined;

  const options = [
    { value: GENERAL, label: "General (not for a specific visit)" },
    ...upcoming.map((a) => ({
      value: a.id,
      label: `${format(parseISO(a.start), "EEE, MMM d · h:mm a")} · ${providerName(dir.providerById.get(a.providerId))}`,
    })),
  ];
  // Keep the picker honest if the linked visit is no longer upcoming (e.g. past): still list it.
  if (linked && !upcoming.some((a) => a.id === linked.id))
    options.push({
      value: linked.id,
      label: `${format(parseISO(linked.start), "EEE, MMM d · h:mm a")} · ${providerName(dir.providerById.get(linked.providerId))}`,
    });

  const loading =
    !patientId || appts.isLoading || forms.isLoading || current.isLoading || dir.isLoading;
  const failed = appts.error ?? forms.error ?? current.error;

  function go(value: string | null) {
    router.replace(
      !value || value === GENERAL ? "/portal/intake" : `/portal/intake?appointmentId=${value}`,
    );
  }

  const header = (
    <PageHeader
      eyebrow="Patient portal"
      title="Intake form"
      description="Tell your care team about your health before your visit. We save as you type, so you can finish later."
    />
  );

  if (loading && !failed)
    return (
      <>
        {header}
        <div
          className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]"
          aria-busy="true"
          aria-label="Loading intake form"
        >
          <div className="space-y-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-44 rounded-3xl" />
            ))}
          </div>
          <Skeleton className="hidden h-72 rounded-3xl lg:block" />
        </div>
      </>
    );

  if (failed)
    return (
      <>
        {header}
        <Card>
          <ErrorState
            error={failed}
            title="We couldn't load your intake form"
            onRetry={() => {
              void appts.refetch();
              void forms.refetch();
              void current.refetch();
            }}
          />
        </Card>
      </>
    );

  if (appointmentId && !linked)
    return (
      <>
        {header}
        <Card>
          <EmptyState
            icon={CalendarCheck}
            title="We couldn't find that appointment"
            description="The link may be out of date. You can still fill in a general intake form."
            action={
              <Link href="/portal/intake" className={buttonVariants()}>
                Open general intake form
              </Link>
            }
          />
        </Card>
      </>
    );

  const form = current.data;
  const previous = (forms.data ?? []).find((f) => f.status === "submitted");

  return (
    <>
      {header}

      {/* ---- which visit is this for? */}
      <div className="animate-fade-up mb-6 flex flex-wrap items-center gap-3 rounded-2xl border bg-white/70 p-3 pl-4 backdrop-blur">
        <ClipboardList className="size-4.5 shrink-0 text-primary" aria-hidden />
        <span id="intake-context-label" className="text-sm font-medium">
          This form is for
        </span>
        <Select items={options} value={appointmentId ?? GENERAL} onValueChange={go}>
          <SelectTrigger
            className="min-w-0 flex-1 basis-64 sm:max-w-md"
            aria-labelledby="intake-context-label"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <IntakeStatusChip status={form?.status} className="ml-auto" />
      </div>

      {form?.status === "submitted" ? (
        <div className="space-y-5">
          <div
            role="status"
            className="animate-fade-up flex flex-wrap items-center gap-4 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-5"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,oklch(0.72_0.16_165),oklch(0.6_0.14_190))] text-white shadow-md">
              <CheckCircle2 className="size-6" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-lg font-semibold text-emerald-950">
                Intake submitted. Thank you!
              </p>
              <p className="flex items-center gap-1.5 text-sm text-emerald-900/80">
                <Lock className="size-3.5" aria-hidden />
                Your answers are locked and your care team can see them.
              </p>
            </div>
            <Link
              href="/portal/appointments"
              className={cn(buttonVariants({ variant: "outline" }), "bg-white/70")}
            >
              My appointments
            </Link>
          </div>
          <IntakeSummary form={form} />
        </div>
      ) : (
        <IntakeFormView
          key={appointmentId ?? GENERAL}
          patientId={patientId!}
          appointmentId={appointmentId}
          initial={form?.data ?? prefillFrom(previous)}
          prefilled={!form && !!previous}
        />
      )}
    </>
  );
}
