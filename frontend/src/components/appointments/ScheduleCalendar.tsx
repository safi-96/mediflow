"use client";

import { format, isSameDay } from "date-fns";
import { useMemo } from "react";
import { APPT_STATUS_LABELS, APPT_STATUS_STYLES, formatApptRange } from "@/lib/appointments/format";
import { toMinutes } from "@/lib/appointments/slots";
import { patientFullName } from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import type { Appointment, Patient, Provider } from "@/types";

const HOUR_PX = 88;
const DEFAULT_FROM = 8;
const DEFAULT_TO = 18;

const minutesOfDay = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};
const hourLabel = (h: number) => format(new Date(2000, 0, 1, h), "h a");

/**
 * Lightweight day/week time grid. Working hours are lightly shaded, appointments are positioned by
 * their real start/end and coloured by status, and today shows a live "now" line.
 * Cancelled appointments are hidden here (they stay in the list view).
 */
export function ScheduleCalendar({
  days,
  appointments,
  patientById,
  provider,
  now,
  onSelect,
}: {
  days: Date[];
  appointments: Appointment[];
  patientById: Map<string, Patient>;
  /** Used to shade working hours. */
  provider?: Provider;
  now: Date;
  onSelect: (a: Appointment) => void;
}) {
  const visible = useMemo(
    () =>
      appointments.filter(
        (a) => a.status !== "cancelled" && days.some((d) => isSameDay(d, new Date(a.start))),
      ),
    [appointments, days],
  );

  // Grow the time axis if something is booked outside the usual 8-18 window.
  const { fromHour, toHour } = useMemo(() => {
    let from = DEFAULT_FROM;
    let to = DEFAULT_TO;
    for (const a of visible) {
      from = Math.min(from, Math.floor(minutesOfDay(a.start) / 60));
      to = Math.max(to, Math.ceil(minutesOfDay(a.end) / 60));
    }
    for (const w of provider?.weeklyAvailability ?? []) {
      from = Math.min(from, Math.floor(toMinutes(w.start) / 60));
      to = Math.max(to, Math.ceil(toMinutes(w.end) / 60));
    }
    return { fromHour: from, toHour: Math.min(24, to) };
  }, [visible, provider]);

  const hours = Array.from({ length: toHour - fromHour }, (_, i) => fromHour + i);
  const totalH = hours.length * HOUR_PX;
  const yOf = (min: number) => ((min - fromHour * 60) / 60) * HOUR_PX;
  const cols = `3.5rem repeat(${days.length}, minmax(7.5rem, 1fr))`;
  const minWidth = 56 + days.length * 120;

  return (
    <div className="overflow-x-auto rounded-2xl border bg-white/70 backdrop-blur">
      <div style={{ minWidth }}>
        {/* day headers */}
        <div className="grid border-b bg-white/60" style={{ gridTemplateColumns: cols }} role="row">
          <div />
          {days.map((d) => {
            const today = isSameDay(d, now);
            return (
              <div
                key={d.toISOString()}
                role="columnheader"
                className={cn("border-l px-2 py-2.5 text-center", today && "bg-primary/5")}
              >
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {format(d, "EEE")}
                </p>
                <p
                  className={cn(
                    "mx-auto mt-0.5 flex size-8 items-center justify-center rounded-full font-heading text-base font-semibold",
                    today && "bg-brand text-white shadow-md",
                  )}
                >
                  {format(d, "d")}
                </p>
              </div>
            );
          })}
        </div>

        {/* body */}
        <div className="grid" style={{ gridTemplateColumns: cols }}>
          <div className="relative" style={{ height: totalH }} aria-hidden>
            {hours.map((h) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-1/2 text-[0.7rem] text-muted-foreground tabular-nums"
                style={{
                  top: (h - fromHour) * HOUR_PX,
                  display: h === fromHour ? "none" : undefined,
                }}
              >
                {hourLabel(h)}
              </span>
            ))}
          </div>

          {days.map((d) => {
            const today = isSameDay(d, now);
            const dayAppts = visible.filter((a) => isSameDay(new Date(a.start), d));
            const work = (provider?.weeklyAvailability ?? []).filter(
              (w) => w.dayOfWeek === d.getDay(),
            );
            const nowMin = now.getHours() * 60 + now.getMinutes();
            return (
              <div
                key={d.toISOString()}
                role="group"
                aria-label={`${format(d, "EEEE, MMMM d")}, ${dayAppts.length} appointments`}
                className={cn("relative border-l", today && "bg-primary/[0.025]")}
                style={{ height: totalH }}
              >
                {hours.map((h) => (
                  <div
                    key={h}
                    aria-hidden
                    className="absolute inset-x-0 border-t border-border/60"
                    style={{ top: (h - fromHour) * HOUR_PX }}
                  />
                ))}
                {work.map((w) => (
                  <div
                    key={w.start}
                    aria-hidden
                    className="absolute inset-x-0 bg-primary/[0.06]"
                    style={{
                      top: yOf(toMinutes(w.start)),
                      height: ((toMinutes(w.end) - toMinutes(w.start)) / 60) * HOUR_PX,
                    }}
                  />
                ))}

                {dayAppts.map((a) => {
                  const top = yOf(minutesOfDay(a.start));
                  const height = Math.max(
                    ((Date.parse(a.end) - Date.parse(a.start)) / 3_600_000) * HOUR_PX - 3,
                    24,
                  );
                  const p = patientById.get(a.patientId);
                  const name = p ? patientFullName(p) : "Patient";
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onSelect(a)}
                      aria-label={`${formatApptRange(a)}, ${name}, ${APPT_STATUS_LABELS[a.status]}`}
                      className={cn(
                        "absolute inset-x-1 overflow-hidden rounded-lg border-l-4 px-2 py-0.5 text-left text-xs leading-tight shadow-sm transition-all duration-200 outline-none hover:z-10 hover:-translate-y-px hover:shadow-md focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/60",
                        APPT_STATUS_STYLES[a.status].block,
                      )}
                      style={{ top: top + 1, height }}
                    >
                      <span className="block truncate font-semibold">{name}</span>
                      <span className="block truncate opacity-80 tabular-nums">
                        {format(new Date(a.start), "h:mm")} – {format(new Date(a.end), "h:mm a")}
                      </span>
                      {height > 56 && a.reason && (
                        <span className="mt-0.5 block truncate opacity-70">{a.reason}</span>
                      )}
                    </button>
                  );
                })}

                {today && nowMin >= fromHour * 60 && nowMin <= toHour * 60 && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                    style={{ top: yOf(nowMin) }}
                  >
                    <span className="-ml-1 size-2.5 rounded-full bg-rose-500 shadow-[0_0_0_3px_oklch(0.65_0.2_15/0.25)]" />
                    <span className="h-px flex-1 bg-rose-500" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
