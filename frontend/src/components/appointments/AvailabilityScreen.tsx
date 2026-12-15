"use client";

import { CalendarClock, Clock, Copy, Loader2, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorMessageBox } from "@/components/common/ErrorMessageBox";
import { ErrorState, errorMessage } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatTile } from "@/components/ui-extras";
import { Button } from "@/components/ui/button";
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
import {
  DAY_LABELS,
  WEEK_ORDER,
  fromMinutes,
  toMinutes,
  validateWeeklyAvailability,
  weeklyHours,
} from "@/lib/appointments/slots";
import { useAuth } from "@/lib/auth";
import { useProvider, useUpdateProvider } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Provider, WeeklySlot } from "@/types";

type Draft = Record<number, { start: string; end: string }[]>;

const DURATIONS = [15, 20, 30, 45, 60].map((m) => ({ value: String(m), label: `${m} minutes` }));
const DEFAULT_RANGE = { start: "09:00", end: "17:00" };
const BAR_FROM = 6 * 60;
const BAR_TO = 20 * 60;

const toDraft = (slots: readonly WeeklySlot[]): Draft => {
  const d: Draft = {};
  for (const s of slots) (d[s.dayOfWeek] ??= []).push({ start: s.start, end: s.end });
  for (const k of Object.keys(d)) d[Number(k)].sort((a, b) => a.start.localeCompare(b.start));
  return d;
};
const toSlots = (d: Draft): WeeklySlot[] =>
  WEEK_ORDER.flatMap((day) => (d[day] ?? []).map((r) => ({ dayOfWeek: day, ...r })));

/** `/provider/availability`: weekly working hours that drive which slots patients can book. */
export function AvailabilityScreen() {
  const { user } = useAuth();
  const q = useProvider(user?.providerId);

  return (
    <>
      <PageHeader
        eyebrow="Provider workspace"
        title="Working hours"
        description="Set the hours you see patients. Open slots are generated from these hours, so changes apply to new bookings straight away."
      />
      {!user?.providerId ? (
        <EmptyState
          icon={CalendarClock}
          title="No provider profile"
          description="This account isn't linked to a provider."
        />
      ) : q.isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading working hours">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : q.isError || !q.data ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isFetching} />
      ) : (
        <Editor key={q.data.updatedAt} provider={q.data} />
      )}
    </>
  );
}

function Editor({ provider }: { provider: Provider }) {
  const update = useUpdateProvider();
  const saved = useMemo(() => toDraft(provider.weeklyAvailability), [provider]);
  const [draft, setDraft] = useState<Draft>(saved);
  const [duration, setDuration] = useState(provider.appointmentDurationMin);
  const [error, setError] = useState<string>();

  const slots = toSlots(draft);
  const problem = validateWeeklyAvailability(slots);
  const dirty =
    JSON.stringify(toSlots(draft)) !== JSON.stringify(toSlots(saved)) ||
    duration !== provider.appointmentDurationMin;
  const hours = weeklyHours(slots);
  const days = WEEK_ORDER.filter((d) => (draft[d] ?? []).length > 0).length;
  const perWeek = slots.reduce(
    (n, s) => n + Math.floor((toMinutes(s.end) - toMinutes(s.start)) / duration),
    0,
  );

  const setDay = (day: number, ranges: { start: string; end: string }[]) =>
    setDraft((d) => ({ ...d, [day]: ranges }));

  async function save() {
    setError(undefined);
    try {
      await update.mutateAsync({
        id: provider.id,
        patch: { weeklyAvailability: slots, appointmentDurationMin: duration },
      });
      toast.success("Working hours saved");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Hours per week"
          value={Math.round(hours * 10) / 10}
          icon={Clock}
          index={0}
        />
        <StatTile label="Working days" value={days} icon={CalendarClock} tone="indigo" index={1} />
        <StatTile
          label="Bookable slots / week"
          value={perWeek}
          icon={Copy}
          tone="emerald"
          index={2}
        />
      </div>

      <Card className="gap-0 p-0">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b p-5">
          <div className="space-y-1.5">
            <label htmlFor="visit-length" className="text-sm font-medium">
              Visit length
            </label>
            <Select
              value={String(duration)}
              onValueChange={(v) => v && setDuration(Number(v))}
              items={DURATIONS}
            >
              <SelectTrigger id="visit-length" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DURATIONS.map((d) => (
                  <SelectItem key={d.value} value={d.value}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              setDraft(
                toDraft(
                  WEEK_ORDER.slice(0, 5).map((dayOfWeek) => ({ dayOfWeek, ...DEFAULT_RANGE })),
                ),
              )
            }
          >
            <RotateCcw aria-hidden />
            Mon–Fri, 9 to 5
          </Button>
        </div>

        <ul className="divide-y" aria-label="Weekly hours">
          {WEEK_ORDER.map((day) => {
            const ranges = draft[day] ?? [];
            const on = ranges.length > 0;
            const dayProblem = validateWeeklyAvailability(
              ranges.map((r) => ({ dayOfWeek: day, ...r })),
            );
            return (
              <li
                key={day}
                className="grid gap-3 p-4 sm:grid-cols-[11rem_1fr] sm:items-start sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${DAY_LABELS[day]} working`}
                    onClick={() => setDay(day, on ? [] : [{ ...DEFAULT_RANGE }])}
                    className={cn(
                      "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-300 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      on ? "border-transparent bg-brand" : "bg-muted",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-300",
                        on && "translate-x-5",
                      )}
                    />
                  </button>
                  <span className={cn("font-medium", !on && "text-muted-foreground")}>
                    {DAY_LABELS[day]}
                  </span>
                </div>

                <div className="min-w-0 space-y-2">
                  {!on ? (
                    <p className="py-1.5 text-sm text-muted-foreground">Not working</p>
                  ) : (
                    <>
                      {ranges.map((r, i) => (
                        <div key={i} className="flex flex-wrap items-center gap-2">
                          <Input
                            type="time"
                            step={300}
                            value={r.start}
                            aria-label={`${DAY_LABELS[day]} range ${i + 1} start`}
                            onChange={(e) =>
                              setDay(
                                day,
                                ranges.map((x, j) =>
                                  j === i ? { ...x, start: e.target.value } : x,
                                ),
                              )
                            }
                            className="w-32"
                          />
                          <span className="text-muted-foreground" aria-hidden>
                            to
                          </span>
                          <Input
                            type="time"
                            step={300}
                            value={r.end}
                            aria-label={`${DAY_LABELS[day]} range ${i + 1} end`}
                            onChange={(e) =>
                              setDay(
                                day,
                                ranges.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)),
                              )
                            }
                            className="w-32"
                          />
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${DAY_LABELS[day]} range ${i + 1}`}
                            onClick={() =>
                              setDay(
                                day,
                                ranges.filter((_, j) => j !== i),
                              )
                            }
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                      ))}
                      <DayBar ranges={ranges} />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const lastEnd = toMinutes(ranges[ranges.length - 1].end);
                            const start = Math.min(lastEnd + 60, 22 * 60);
                            setDay(day, [
                              ...ranges,
                              {
                                start: fromMinutes(start),
                                end: fromMinutes(Math.min(start + 180, 23 * 60 + 55)),
                              },
                            ]);
                          }}
                        >
                          <Plus aria-hidden />
                          Add hours (e.g. after a break)
                        </Button>
                        {day === 1 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setDraft((d) => ({
                                ...d,
                                2: structuredClone(ranges),
                                3: structuredClone(ranges),
                                4: structuredClone(ranges),
                                5: structuredClone(ranges),
                              }))
                            }
                          >
                            <Copy aria-hidden />
                            Copy to Tue–Fri
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                  {dayProblem && (
                    <p role="alert" className="text-sm font-medium text-destructive">
                      {dayProblem.replace(/^[A-Za-z]+: /, "")}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="space-y-3 border-t bg-muted/30 p-4 sm:px-5">
          <ErrorMessageBox message={error} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Appointments already booked outside new hours are kept.
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                disabled={!dirty || update.isPending}
                onClick={() => {
                  setDraft(saved);
                  setDuration(provider.appointmentDurationMin);
                  setError(undefined);
                }}
              >
                Discard changes
              </Button>
              <Button onClick={save} disabled={!dirty || !!problem || update.isPending}>
                {update.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden />
                ) : (
                  <Save aria-hidden />
                )}
                Save working hours
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </>
  );
}

/** Thin 6am-8pm bar showing where the day's hours fall. */
function DayBar({ ranges }: { ranges: { start: string; end: string }[] }) {
  const span = BAR_TO - BAR_FROM;
  return (
    <div aria-hidden className="relative h-1.5 max-w-md overflow-hidden rounded-full bg-muted">
      {ranges.map((r, i) => {
        const a = Math.max(BAR_FROM, toMinutes(r.start));
        const b = Math.min(BAR_TO, toMinutes(r.end));
        if (b <= a) return null;
        return (
          <span
            key={i}
            className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[oklch(0.7_0.14_192)] to-[oklch(0.55_0.17_265)] transition-all duration-500"
            style={{
              left: `${((a - BAR_FROM) / span) * 100}%`,
              width: `${((b - a) / span) * 100}%`,
            }}
          />
        );
      })}
    </div>
  );
}
