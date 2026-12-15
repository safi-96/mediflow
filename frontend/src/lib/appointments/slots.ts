import type { Provider, WeeklySlot } from "@/types";

/** Pure schedule maths shared by the mock API and the UI (no I/O, no clock). */

export const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
/** Display order: Monday first. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const fromMinutes = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export interface SlotWindow {
  start: string;
  end: string;
}

/** Local calendar date -> YYYY-MM-DD. */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
/** YYYY-MM-DD -> local Date at midnight. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Every bookable window (ISO start/end) a provider offers on a local date, ignoring bookings. */
export function generateSlots(
  provider: Pick<Provider, "weeklyAvailability" | "appointmentDurationMin" | "active">,
  dateKey: string,
): SlotWindow[] {
  if (!provider.active) return [];
  const [y, m, d] = dateKey.split("-").map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  const dur = provider.appointmentDurationMin;
  const out: SlotWindow[] = [];
  for (const w of provider.weeklyAvailability.filter((x) => x.dayOfWeek === dow)) {
    for (let t = toMinutes(w.start); t + dur <= toMinutes(w.end); t += dur) {
      out.push({
        start: new Date(y, m - 1, d, Math.floor(t / 60), t % 60).toISOString(),
        end: new Date(y, m - 1, d, Math.floor((t + dur) / 60), (t + dur) % 60).toISOString(),
      });
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** Does the provider work on this weekday (0 = Sunday)? */
export function worksOnWeekday(
  provider: Pick<Provider, "weeklyAvailability" | "active">,
  dayOfWeek: number,
): boolean {
  return provider.active && provider.weeklyAvailability.some((w) => w.dayOfWeek === dayOfWeek);
}

/** Returns a human message when the working hours are invalid, otherwise null. */
export function validateWeeklyAvailability(slots: readonly WeeklySlot[]): string | null {
  for (const s of slots) {
    if (toMinutes(s.end) <= toMinutes(s.start))
      return `${DAY_LABELS[s.dayOfWeek]}: end time must be after start time`;
  }
  for (let day = 0; day < 7; day++) {
    const ranges = slots
      .filter((s) => s.dayOfWeek === day)
      .map((s) => [toMinutes(s.start), toMinutes(s.end)] as const)
      .sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < ranges.length; i++) {
      if (ranges[i][0] < ranges[i - 1][1])
        return `${DAY_LABELS[day]}: working hours overlap each other`;
    }
  }
  return null;
}

/** Total bookable hours per week, for the summary on the availability page. */
export function weeklyHours(slots: readonly WeeklySlot[]): number {
  return slots.reduce((sum, s) => sum + (toMinutes(s.end) - toMinutes(s.start)), 0) / 60;
}
