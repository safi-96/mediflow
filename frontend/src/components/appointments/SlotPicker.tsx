"use client";

import { addDays, format, startOfDay } from "date-fns";
import { CalendarX2, Clock, Moon, Sun, Sunrise } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { fromDateKey, toDateKey, worksOnWeekday } from "@/lib/appointments/slots";
import { useSlots } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Provider } from "@/types";

export interface PickedSlot {
  start: string;
  end: string;
}

/** How far ahead people can book. */
const BOOKING_WINDOW_DAYS = 90;

const PARTS = [
  { key: "morning", label: "Morning", icon: Sunrise, test: (h: number) => h < 12 },
  { key: "afternoon", label: "Afternoon", icon: Sun, test: (h: number) => h >= 12 && h < 17 },
  { key: "evening", label: "Evening", icon: Moon, test: (h: number) => h >= 17 },
] as const;

/**
 * Calendar + time-slot grid for one provider. Used by the booking wizard and by Reschedule.
 * Days the provider does not work are disabled; slots that are taken are shown but not selectable.
 */
export function SlotPicker({
  provider,
  date,
  onDateChange,
  value,
  onChange,
  className,
}: {
  provider: Provider;
  /** Selected local date, YYYY-MM-DD */
  date: string | undefined;
  onDateChange: (date: string | undefined) => void;
  value: PickedSlot | null;
  onChange: (slot: PickedSlot | null) => void;
  className?: string;
}) {
  const today = startOfDay(new Date());
  const last = addDays(today, BOOKING_WINDOW_DAYS);
  const { data: slots, isLoading, isError, error, refetch } = useSlots(provider.id, date);

  const openCount = slots?.filter((s) => s.available).length ?? 0;

  return (
    <div className={cn("grid gap-6 md:grid-cols-[auto_1fr]", className)}>
      <div className="mx-auto w-fit rounded-2xl border bg-white/70 p-2 shadow-sm backdrop-blur md:mx-0">
        <Calendar
          mode="single"
          selected={date ? fromDateKey(date) : undefined}
          onSelect={(d) => {
            onChange(null);
            onDateChange(d ? toDateKey(d) : undefined);
          }}
          disabled={(d) => d < today || d > last || !worksOnWeekday(provider, d.getDay())}
          defaultMonth={date ? fromDateKey(date) : today}
          startMonth={today}
          endMonth={last}
          className="[--cell-size:--spacing(10)] sm:[--cell-size:--spacing(11)]"
          aria-label="Choose a date"
        />
      </div>

      <div className="min-w-0" aria-live="polite">
        {!date ? (
          <EmptyState
            icon={Clock}
            title="Pick a date"
            description="Choose an available day (the darker dates) to see open times."
            className="py-8"
          />
        ) : isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading available times">
            <Skeleton className="h-5 w-48" />
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-10 rounded-xl" />
              ))}
            </div>
          </div>
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : !slots || slots.length === 0 || openCount === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title={slots && slots.length > 0 ? "Fully booked" : "No times on this day"}
            description="Try another date. Darker dates still have availability."
            className="py-8"
          />
        ) : (
          <div className="space-y-5">
            <p className="text-sm font-medium">
              {format(fromDateKey(date), "EEEE, MMMM d")}
              <span className="ml-2 font-normal text-muted-foreground">
                {openCount} of {slots.length} times open
              </span>
            </p>
            {PARTS.map((part) => {
              const inPart = slots.filter((s) => part.test(new Date(s.start).getHours()));
              if (inPart.length === 0) return null;
              return (
                <fieldset key={part.key} className="space-y-2">
                  <legend className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    <part.icon className="size-3.5" aria-hidden />
                    {part.label}
                  </legend>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {inPart.map((s) => {
                      const selected = value?.start === s.start;
                      const label = format(new Date(s.start), "h:mm a");
                      return (
                        <button
                          key={s.start}
                          type="button"
                          disabled={!s.available}
                          aria-pressed={selected}
                          aria-label={s.available ? label : `${label}, already booked`}
                          onClick={() => onChange({ start: s.start, end: s.end })}
                          className={cn(
                            "h-10 rounded-xl border text-sm font-medium tabular-nums transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                            s.available &&
                              !selected &&
                              "border-border bg-white/80 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md",
                            selected &&
                              "border-transparent bg-brand text-white shadow-[0_8px_20px_-8px_oklch(0.45_0.14_240/0.8)]",
                            !s.available &&
                              "cursor-not-allowed border-dashed bg-muted/50 text-muted-foreground/70 line-through",
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
