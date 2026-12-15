"use client";

import { format, isSameDay } from "date-fns";
import {
  CalendarPlus,
  CalendarSearch,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock4,
  LogIn,
  Search,
  X,
  CalendarDays,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatTile } from "@/components/ui-extras";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { APPT_STATUS_LABELS, providerName } from "@/lib/appointments/format";
import { toDateKey } from "@/lib/appointments/slots";
import {
  useAppointments,
  useDebouncedValue,
  useDirectory,
  useNow,
  usePatientDirectory,
} from "@/lib/hooks";
import { patientFullName } from "@/lib/patients/format";
import { AppointmentStatusSchema } from "@/types";
import { AppointmentDrawer } from "./AppointmentDrawer";
import { AppointmentTable } from "./AppointmentTable";

const PAGE_SIZE = 10;
const WHEN = [
  { value: "upcoming", label: "Upcoming" },
  { value: "today", label: "Today" },
  { value: "past", label: "Past" },
  { value: "all", label: "All dates" },
];
const STATUS_ITEMS = [
  { value: "all", label: "All statuses" },
  ...AppointmentStatusSchema.options.map((s) => ({ value: s, label: APPT_STATUS_LABELS[s] })),
];

/** `/reception/appointments`: every appointment, filterable, with check-in and the action drawer. */
export function ReceptionAppointmentsScreen() {
  const now = useNow();
  const dir = useDirectory();
  const patients = usePatientDirectory();
  const q = useAppointments();

  const [providerId, setProviderId] = useState("all");
  const [status, setStatus] = useState("all");
  const [when, setWhen] = useState("upcoming");
  const [date, setDate] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const search = useDebouncedValue(searchInput.trim().toLowerCase(), 250);

  const all = useMemo(() => q.data ?? [], [q.data]);
  const filtered = useMemo(() => {
    const rows = all
      .filter((a) => providerId === "all" || a.providerId === providerId)
      .filter((a) => status === "all" || a.status === status)
      .filter((a) => {
        if (date) return toDateKey(new Date(a.start)) === date;
        if (when === "today") return isSameDay(new Date(a.start), now);
        if (when === "upcoming") return Date.parse(a.end) >= now.getTime();
        if (when === "past") return Date.parse(a.end) < now.getTime();
        return true;
      })
      .filter((a) => {
        if (!search) return true;
        const p = patients.patientById.get(a.patientId);
        return !!p && patientFullName(p).toLowerCase().includes(search);
      });
    return [...rows].sort((a, b) =>
      when === "past" && !date ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start),
    );
  }, [all, providerId, status, when, date, search, now, patients.patientById]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filtersActive =
    providerId !== "all" || status !== "all" || !!date || !!search || when !== "upcoming";

  const today = all.filter((a) => isSameDay(new Date(a.start), now) && a.status !== "cancelled");
  const loading = q.isLoading || dir.isLoading || patients.isLoading;

  const providerItems = [
    { value: "all", label: "All providers" },
    ...dir.providers.map((p) => ({ value: p.id, label: providerName(p) })),
  ];

  const reset = () => {
    setProviderId("all");
    setStatus("all");
    setWhen("upcoming");
    setDate("");
    setSearchInput("");
    setPage(1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Front desk"
        title="Appointments"
        description="Schedule visits for patients, check them in, and keep the day running smoothly."
        actions={
          <Link href="/reception/appointments/new" className={buttonVariants()}>
            <CalendarPlus aria-hidden />
            Schedule appointment
          </Link>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Today"
          value={today.length}
          hint="appointments"
          icon={CalendarDays}
          loading={loading}
          index={0}
        />
        <StatTile
          label="Awaiting confirmation"
          value={all.filter((a) => a.status === "requested").length}
          hint="requested"
          icon={Clock4}
          tone="amber"
          loading={loading}
          index={1}
        />
        <StatTile
          label="Checked in"
          value={today.filter((a) => a.status === "checked_in").length}
          hint="in the waiting room"
          icon={LogIn}
          tone="teal"
          loading={loading}
          index={2}
        />
        <StatTile
          label="Completed"
          value={today.filter((a) => a.status === "completed").length}
          hint="today"
          icon={CheckCheck}
          tone="emerald"
          loading={loading}
          index={3}
        />
      </div>

      <Card className="gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search by patient name"
              aria-label="Search by patient name"
              className="pl-10"
            />
          </div>
          <Select
            value={providerId}
            onValueChange={(v) => {
              setProviderId(v ?? "all");
              setPage(1);
            }}
            items={providerItems}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Filter by provider">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {providerItems.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v ?? "all");
              setPage(1);
            }}
            items={STATUS_ITEMS}
          >
            <SelectTrigger className="w-full sm:w-40" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_ITEMS.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={when}
            onValueChange={(v) => {
              setWhen(v ?? "upcoming");
              setPage(1);
            }}
            items={WHEN}
            disabled={!!date}
          >
            <SelectTrigger
              className="w-full sm:w-36"
              aria-label="Filter by period"
              disabled={!!date}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WHEN.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by date"
            className="w-full sm:w-40"
          />
          {filtersActive && (
            <Button variant="ghost" onClick={reset}>
              <X aria-hidden />
              Clear filters
            </Button>
          )}
        </div>

        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading appointments">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isFetching} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={CalendarSearch}
            title={filtersActive ? "No appointments match" : "No appointments yet"}
            description={
              filtersActive
                ? `Nothing found${date ? ` on ${format(new Date(`${date}T00:00`), "MMM d")}` : ""}. Try widening your filters.`
                : "Schedule the first appointment for a patient."
            }
            action={
              filtersActive ? (
                <Button variant="outline" onClick={reset}>
                  Clear filters
                </Button>
              ) : (
                <Link href="/reception/appointments/new" className={buttonVariants()}>
                  Schedule appointment
                </Link>
              )
            }
          />
        ) : (
          <>
            <AppointmentTable
              appointments={pageRows}
              patientById={patients.patientById}
              providerById={dir.providerById}
              showProvider
              onOpen={(a) => setOpenId(a.id)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <p aria-live="polite">
                Showing {(current - 1) * PAGE_SIZE + 1}–
                {Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length}
                {all.length !== filtered.length && ` (filtered from ${all.length})`}
              </p>
              {pages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={current <= 1}
                    onClick={() => setPage(current - 1)}
                  >
                    <ChevronLeft aria-hidden />
                    Previous
                  </Button>
                  <span className="tabular-nums">
                    Page {current} of {pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={current >= pages}
                    onClick={() => setPage(current + 1)}
                  >
                    Next
                    <ChevronRight aria-hidden />
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </Card>

      <AppointmentDrawer appointmentId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
