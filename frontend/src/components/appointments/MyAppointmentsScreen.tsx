"use client";

import { CalendarCheck, CalendarPlus, History } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isUpcoming } from "@/lib/appointments/format";
import { useAuth } from "@/lib/auth";
import { useAppointments, useDirectory } from "@/lib/hooks";
import { AppointmentActions } from "./AppointmentActions";
import { IntakeLink } from "@/components/intake/IntakeLink";
import { AppointmentCard } from "./AppointmentCard";

/** `/portal/appointments`: Upcoming and History tabs with reschedule + cancel. */
export function MyAppointmentsScreen() {
  const { user } = useAuth();
  const dir = useDirectory();
  const q = useAppointments({ patientId: user?.patientId });

  const all = q.data ?? [];
  const upcoming = all.filter((a) => isUpcoming(a));
  const history = all.filter((a) => !isUpcoming(a)).sort((a, b) => b.start.localeCompare(a.start));

  const bookButton = (
    <Link href="/portal/appointments/new" className={buttonVariants()}>
      <CalendarPlus aria-hidden />
      Book appointment
    </Link>
  );

  return (
    <>
      <PageHeader
        eyebrow="Patient portal"
        title="My appointments"
        description="See what's coming up, move a visit, or cancel it. Your care team is notified of every change."
        actions={bookButton}
      />

      {q.isLoading || dir.isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading appointments">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isFetching} />
      ) : (
        <Tabs defaultValue="upcoming" className="gap-5">
          <TabsList className="h-11 rounded-xl border bg-white/70 p-1 backdrop-blur">
            <TabsTrigger
              value="upcoming"
              className="rounded-lg px-4 data-active:bg-[linear-gradient(135deg,var(--brand-from),var(--brand-to))] data-active:text-white data-active:hover:text-white data-active:shadow-md"
            >
              Upcoming
              <span className="rounded-full bg-black/10 px-1.5 text-xs tabular-nums">
                {upcoming.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="history"
              className="rounded-lg px-4 data-active:bg-[linear-gradient(135deg,var(--brand-from),var(--brand-to))] data-active:text-white data-active:hover:text-white data-active:shadow-md"
            >
              History
              <span className="rounded-full bg-black/10 px-1.5 text-xs tabular-nums">
                {history.length}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-3">
            {upcoming.length === 0 ? (
              <EmptyState
                icon={CalendarCheck}
                title="No upcoming appointments"
                description="Book a visit in under a minute: pick a location, provider and time."
                action={bookButton}
              />
            ) : (
              upcoming.map((a, i) => (
                <div key={a.id} style={{ "--i": i } as React.CSSProperties}>
                  <AppointmentCard
                    appointment={a}
                    provider={dir.providerById.get(a.providerId)}
                    facility={dir.facilityById.get(a.facilityId)}
                    actions={<AppointmentActions appointment={a} size="sm" />}
                    footer={<IntakeLink patientId={user?.patientId} appointmentId={a.id} />}
                  />
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="history" className="space-y-3">
            {history.length === 0 ? (
              <EmptyState
                icon={History}
                title="No past appointments yet"
                description="Completed, cancelled and missed visits will show up here."
              />
            ) : (
              history.map((a, i) => (
                <div key={a.id} style={{ "--i": i } as React.CSSProperties}>
                  <AppointmentCard
                    appointment={a}
                    muted
                    provider={dir.providerById.get(a.providerId)}
                    facility={dir.facilityById.get(a.facilityId)}
                  />
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}
