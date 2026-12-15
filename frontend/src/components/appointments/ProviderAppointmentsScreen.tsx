"use client";

import { addDays, addWeeks, endOfWeek, format, isSameDay, isSameWeek, startOfWeek } from "date-fns";
import {
  CalendarDays,
  CalendarSearch,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock4,
  LogIn,
  UserRound,
} from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatTile } from "@/components/ui-extras";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { APPT_STATUS_STYLES, APPT_STATUS_LABELS } from "@/lib/appointments/format";
import { worksOnWeekday } from "@/lib/appointments/slots";
import { useAuth } from "@/lib/auth";
import {
  useAppointments,
  useDirectory,
  useNow,
  usePatientDirectory,
  useProvider,
} from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { AppointmentStatus } from "@/types";
import { AppointmentDrawer } from "./AppointmentDrawer";
import { AppointmentTable } from "./AppointmentTable";
import { ScheduleCalendar } from "./ScheduleCalendar";

type View = "day" | "week" | "list";
const VIEWS: { value: View; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "list", label: "List" },
];
const LIST_FILTERS = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All" },
];
const LEGEND: AppointmentStatus[] = ["requested", "booked", "checked_in", "completed", "no_show"];

/** `/provider/appointments`: day / week calendar + list, with the appointment drawer. */
export function ProviderAppointmentsScreen() {
  const { user } = useAuth();
  const now = useNow();
  const providerId = user?.providerId;
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [listFilter, setListFilter] = useState("upcoming");
  const [openId, setOpenId] = useState<string | null>(null);

  const dir = useDirectory();
  const provider = useProvider(providerId);
  const patients = usePatientDirectory();
  const q = useAppointments({ providerId });
  const all = useMemo(() => q.data ?? [], [q.data]);

  const days = useMemo(() => {
    if (view === "day") return [anchor];
    const monday = startOfWeek(anchor, { weekStartsOn: 1 });
    const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    // Weekends only appear when the provider works or has bookings then.
    return week.filter(
      (d, i) =>
        i < 5 ||
        (provider.data && worksOnWeekday(provider.data, d.getDay())) ||
        all.some((a) => a.status !== "cancelled" && isSameDay(new Date(a.start), d)),
    );
  }, [view, anchor, provider.data, all]);

  const today = all.filter((a) => isSameDay(new Date(a.start), now) && a.status !== "cancelled");
  const stats = {
    total: today.length,
    waiting: today.filter((a) => a.status === "checked_in").length,
    upcoming: today.filter((a) => a.status === "booked" || a.status === "requested").length,
    done: today.filter((a) => a.status === "completed").length,
  };

  const listItems = useMemo(() => {
    const live = (a: (typeof all)[number]) =>
      ["requested", "booked", "checked_in"].includes(a.status);
    const rows =
      listFilter === "all"
        ? all
        : listFilter === "past"
          ? all.filter((a) => !live(a) || Date.parse(a.end) < now.getTime())
          : all.filter((a) => live(a) && Date.parse(a.end) >= now.getTime());
    return [...rows].sort((a, b) =>
      listFilter === "past" ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start),
    );
  }, [all, listFilter, now]);

  function step(delta: -1 | 1) {
    setAnchor((d) => (view === "day" ? addDays(d, delta) : addWeeks(d, delta)));
  }
  const isCurrent =
    view === "day" ? isSameDay(anchor, now) : isSameWeek(anchor, now, { weekStartsOn: 1 });
  const rangeLabel =
    view === "day"
      ? format(anchor, "EEEE, MMMM d")
      : `${format(startOfWeek(anchor, { weekStartsOn: 1 }), "MMM d")} – ${format(endOfWeek(anchor, { weekStartsOn: 1 }), "MMM d, yyyy")}`;

  const loading = q.isLoading || dir.isLoading || patients.isLoading;

  return (
    <>
      <PageHeader
        eyebrow="Provider workspace"
        title="My schedule"
        description="Your day at a glance. Open any appointment to see the patient and take action."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Today"
          value={stats.total}
          hint="appointments"
          icon={CalendarDays}
          loading={loading}
          index={0}
        />
        <StatTile
          label="Waiting"
          value={stats.waiting}
          hint="checked in"
          icon={LogIn}
          tone="teal"
          loading={loading}
          index={1}
        />
        <StatTile
          label="Still to see"
          value={stats.upcoming}
          hint="booked today"
          icon={Clock4}
          tone="indigo"
          loading={loading}
          index={2}
        />
        <StatTile
          label="Completed"
          value={stats.done}
          hint="today"
          icon={CheckCheck}
          tone="emerald"
          loading={loading}
          index={3}
        />
      </div>

      <Card className="gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Calendar view"
            className="inline-flex rounded-xl border bg-white/70 p-1"
          >
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                aria-pressed={view === v.value}
                onClick={() => setView(v.value)}
                className={cn(
                  "h-8 rounded-lg px-4 text-sm font-medium transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  view === v.value
                    ? "bg-brand text-white shadow-md"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {v.label}
              </button>
            ))}
          </div>

          {view === "list" ? (
            <Select
              value={listFilter}
              onValueChange={(v) => v && setListFilter(v)}
              items={LIST_FILTERS}
            >
              <SelectTrigger className="w-40" aria-label="Which appointments">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LIST_FILTERS.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => step(-1)}
                aria-label={`Previous ${view}`}
              >
                <ChevronLeft aria-hidden />
              </Button>
              <Button variant="outline" onClick={() => setAnchor(new Date())} disabled={isCurrent}>
                Today
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => step(1)}
                aria-label={`Next ${view}`}
              >
                <ChevronRight aria-hidden />
              </Button>
              <p className="ml-1 min-w-0 text-sm font-medium" aria-live="polite">
                {rangeLabel}
              </p>
            </div>
          )}
        </div>

        {!providerId ? (
          <EmptyState
            icon={UserRound}
            title="No provider profile"
            description="This account isn't linked to a provider."
          />
        ) : loading ? (
          <div aria-busy="true" aria-label="Loading schedule">
            <Skeleton className="h-96 w-full rounded-2xl" />
          </div>
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isFetching} />
        ) : view === "list" ? (
          listItems.length === 0 ? (
            <EmptyState
              icon={CalendarSearch}
              title={listFilter === "past" ? "No past appointments" : "Nothing scheduled"}
              description="New bookings from patients and the front desk will appear here."
            />
          ) : (
            <AppointmentTable
              appointments={listItems}
              patientById={patients.patientById}
              providerById={dir.providerById}
              onOpen={(a) => setOpenId(a.id)}
            />
          )
        ) : (
          <>
            <ScheduleCalendar
              days={days}
              appointments={all}
              patientById={patients.patientById}
              provider={provider.data}
              now={now}
              onSelect={(a) => setOpenId(a.id)}
            />
            <ul
              className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"
              aria-label="Legend"
            >
              {LEGEND.map((s) => (
                <li key={s} className="flex items-center gap-1.5">
                  <span
                    className={cn("size-2.5 rounded-full", APPT_STATUS_STYLES[s].dot)}
                    aria-hidden
                  />
                  {APPT_STATUS_LABELS[s]}
                </li>
              ))}
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary/15" aria-hidden />
                Working hours
              </li>
              <li>Cancelled visits are in the List view.</li>
            </ul>
          </>
        )}
      </Card>

      <AppointmentDrawer appointmentId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
