import { format, parseISO } from "date-fns";
import { Clock, MapPin, MessageSquareText } from "lucide-react";
import type { ReactNode } from "react";
import { GradientAvatar } from "@/components/ui-extras";
import { formatApptRange, providerInitials, providerName } from "@/lib/appointments/format";
import { cn } from "@/lib/utils";
import type { Appointment, Facility, Provider } from "@/types";
import { AppointmentStatusBadge } from "./AppointmentStatusBadge";

/** Calendar-page style date square. */
export function DateTile({ iso, muted }: { iso: string; muted?: boolean }) {
  const d = parseISO(iso);
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl leading-none",
        muted
          ? "bg-muted text-muted-foreground"
          : "bg-brand text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.3),0_10px_22px_-10px_oklch(0.45_0.14_240/0.8)]",
      )}
    >
      <span className="text-[0.65rem] font-semibold tracking-widest uppercase opacity-90">
        {format(d, "MMM")}
      </span>
      <span className="font-heading text-xl font-semibold">{format(d, "d")}</span>
    </span>
  );
}

/** One appointment as a card (patient portal). Actions are passed in so the card stays dumb. */
export function AppointmentCard({
  appointment,
  provider,
  facility,
  muted,
  actions,
  footer,
  className,
}: {
  appointment: Appointment;
  provider?: Provider;
  facility?: Facility;
  muted?: boolean;
  actions?: ReactNode;
  /** Full-width strip under the card body (e.g. the intake form status). */
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "lift animate-fade-up rounded-2xl border bg-white/75 p-4 backdrop-blur sm:p-5",
        className,
      )}
      aria-label={`Appointment on ${format(parseISO(appointment.start), "MMMM d")}`}
    >
      <div className="flex flex-wrap items-start gap-4">
        <DateTile iso={appointment.start} muted={muted} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-base font-semibold">
              {format(parseISO(appointment.start), "EEEE")}
            </h3>
            <AppointmentStatusBadge status={appointment.status} />
          </div>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-3.5 shrink-0" aria-hidden />
            {formatApptRange(appointment)}
          </p>
          <div className="flex items-center gap-2 pt-1">
            <GradientAvatar
              name={providerName(provider)}
              initials={providerInitials(provider)}
              size="sm"
            />
            <p className="min-w-0 text-sm">
              <span className="font-medium">{providerName(provider)}</span>
              <span className="text-muted-foreground"> · {provider?.specialty}</span>
            </p>
          </div>
          {facility && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{facility.name}</span>
            </p>
          )}
          {appointment.reason && (
            <p className="flex items-start gap-1.5 pt-1 text-sm">
              <MessageSquareText
                className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span className="min-w-0 break-words">{appointment.reason}</span>
            </p>
          )}
          {appointment.status === "cancelled" && appointment.cancelReason && (
            <p className="text-xs text-muted-foreground">
              Cancellation reason: {appointment.cancelReason}
            </p>
          )}
        </div>
        {actions && <div className="w-full sm:w-auto">{actions}</div>}
      </div>
      {footer && <div className="mt-4 border-t border-dashed pt-3">{footer}</div>}
    </article>
  );
}
