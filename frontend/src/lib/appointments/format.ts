import { format, isSameDay, isValid, parseISO } from "date-fns";
import { SLOT_BLOCKING_STATUSES } from "@/types";
import type { Appointment, AppointmentStatus, Provider, Role } from "@/types";

export const APPT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  requested: "Requested",
  booked: "Booked",
  checked_in: "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

/** `pill` = badge, `dot` = status dot, `block` = calendar block (bg + left accent + text). */
export const APPT_STATUS_STYLES: Record<
  AppointmentStatus,
  { pill: string; dot: string; block: string }
> = {
  requested: {
    pill: "border-amber-200 bg-amber-50 text-amber-900",
    dot: "bg-amber-500",
    block: "border-amber-500 bg-amber-100/90 text-amber-950 hover:bg-amber-100",
  },
  booked: {
    pill: "border-sky-200 bg-sky-50 text-sky-900",
    dot: "bg-sky-500",
    block: "border-sky-500 bg-sky-100/90 text-sky-950 hover:bg-sky-100",
  },
  checked_in: {
    pill: "border-teal-200 bg-teal-50 text-teal-900",
    dot: "bg-teal-500",
    block: "border-teal-500 bg-teal-100/90 text-teal-950 hover:bg-teal-100",
  },
  completed: {
    pill: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
    block: "border-emerald-500 bg-emerald-100/90 text-emerald-950 hover:bg-emerald-100",
  },
  cancelled: {
    pill: "border-slate-300 bg-slate-100 text-slate-700",
    dot: "bg-slate-400",
    block: "border-slate-400 bg-slate-100/90 text-slate-600 line-through hover:bg-slate-100",
  },
  no_show: {
    pill: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
    block: "border-rose-500 bg-rose-100/90 text-rose-950 hover:bg-rose-100",
  },
};

/** Statuses that still occupy the provider's calendar (and can be moved or cancelled). */
export const isLiveStatus = (s: AppointmentStatus) => SLOT_BLOCKING_STATUSES.includes(s);

/** Upcoming = still live and not yet over. Everything else is history. */
export function isUpcoming(a: Pick<Appointment, "status" | "end">, now = new Date()): boolean {
  return isLiveStatus(a.status) && Date.parse(a.end) >= now.getTime();
}

export function providerName(p?: Pick<Provider, "name">): string {
  if (!p) return "Unknown provider";
  return `${p.name.prefix ? `${p.name.prefix} ` : ""}${p.name.given.join(" ")} ${p.name.family}`;
}
export function providerInitials(p?: Pick<Provider, "name">): string {
  return p ? `${p.name.given[0]?.[0] ?? ""}${p.name.family[0] ?? ""}`.toUpperCase() : "?";
}

const safe = (iso: string, fmt: string) => {
  const d = parseISO(iso);
  return isValid(d) ? format(d, fmt) : iso;
};
export const formatApptDay = (iso: string) => safe(iso, "EEE, MMM d");
export const formatApptDayLong = (iso: string) => safe(iso, "EEEE, MMMM d, yyyy");
export const formatApptTime = (iso: string) => safe(iso, "h:mm a");
export const formatApptRange = (a: Pick<Appointment, "start" | "end">) =>
  `${formatApptTime(a.start)} – ${formatApptTime(a.end)}`;
export const formatApptWhen = (a: Pick<Appointment, "start">) =>
  `${formatApptDay(a.start)} at ${formatApptTime(a.start)}`;
export const isToday = (iso: string, now = new Date()) => isSameDay(parseISO(iso), now);

export type AppointmentAction =
  "confirm" | "check_in" | "complete" | "no_show" | "reschedule" | "cancel";

export const ACTION_LABELS: Record<AppointmentAction, string> = {
  confirm: "Confirm",
  check_in: "Check in",
  complete: "Mark complete",
  no_show: "Mark no-show",
  reschedule: "Reschedule",
  cancel: "Cancel appointment",
};

/**
 * What the current user can do with an appointment right now. Mirrors the rules the API enforces
 * (the API stays the real gatekeeper; this just hides buttons that would be refused).
 */
export function availableActions(
  role: Role | null | undefined,
  appt: Pick<Appointment, "status" | "providerId" | "end">,
  ctx: { providerId?: string; now?: Date } = {},
): AppointmentAction[] {
  if (!role || !isLiveStatus(appt.status)) return [];
  const { status } = appt;
  const out: AppointmentAction[] = [];
  if (role === "patient") {
    if (isUpcoming(appt, ctx.now)) out.push("reschedule", "cancel");
    return out;
  }
  if (role === "provider" && appt.providerId !== ctx.providerId) return [];
  if (role !== "provider" && role !== "receptionist") return [];
  if (status === "requested") out.push("confirm");
  if (status === "booked") out.push("check_in");
  if (role === "provider" && (status === "booked" || status === "checked_in")) out.push("complete");
  if (status === "booked") out.push("no_show");
  out.push("reschedule", "cancel");
  return out;
}
