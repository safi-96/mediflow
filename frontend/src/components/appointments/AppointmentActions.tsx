"use client";

import {
  Ban,
  CalendarClock,
  CheckCheck,
  CircleCheck,
  LogIn,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { ACTION_LABELS, availableActions, type AppointmentAction } from "@/lib/appointments/format";
import { useAuth } from "@/lib/auth";
import { useSetAppointmentStatus } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Appointment, AppointmentStatus } from "@/types";
import { CancelAppointmentDialog, NoShowDialog, RescheduleDialog } from "./AppointmentDialogs";

const ICONS: Record<AppointmentAction, LucideIcon> = {
  confirm: CircleCheck,
  check_in: LogIn,
  complete: CheckCheck,
  no_show: UserX,
  reschedule: CalendarClock,
  cancel: Ban,
};
const INSTANT: Partial<Record<AppointmentAction, { status: AppointmentStatus; done: string }>> = {
  confirm: { status: "booked", done: "Appointment confirmed" },
  check_in: { status: "checked_in", done: "Patient checked in" },
  complete: { status: "completed", done: "Marked as complete" },
};

/**
 * The action buttons for one appointment, filtered by what the current role may do, plus the
 * dialogs they open. Used on patient cards, the provider drawer and the reception list.
 */
export function AppointmentActions({
  appointment,
  size = "default",
  className,
}: {
  appointment: Appointment;
  size?: "default" | "sm";
  className?: string;
}) {
  const { user } = useAuth();
  const setStatus = useSetAppointmentStatus();
  // `which` is kept after closing so the dialog can animate out; dialogs mount on first use only.
  const [which, setWhich] = useState<"reschedule" | "cancel" | "no_show" | null>(null);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const actions = availableActions(user?.role, appointment, { providerId: user?.providerId });
  if (actions.length === 0) return null;

  async function run(action: AppointmentAction) {
    if (action === "reschedule" || action === "cancel" || action === "no_show") {
      setWhich(action);
      setOpen(true);
      return;
    }
    const spec = INSTANT[action];
    if (!spec) return;
    try {
      await setStatus.mutateAsync({ id: appointment.id, status: spec.status });
      toast.success(spec.done);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const primary: AppointmentAction[] = ["confirm", "check_in", "complete"];
  return (
    <>
      <div className={cn("flex flex-wrap gap-2", className)}>
        {actions.map((action) => {
          const Icon = ICONS[action];
          return (
            <Button
              key={action}
              size={size}
              variant={
                action === "cancel"
                  ? "destructive"
                  : primary.includes(action)
                    ? "default"
                    : "outline"
              }
              disabled={setStatus.isPending}
              onClick={() => run(action)}
            >
              <Icon aria-hidden />
              {ACTION_LABELS[action]}
            </Button>
          );
        })}
      </div>
      {which === "reschedule" && (
        <RescheduleDialog appointment={appointment} open={open} onClose={close} />
      )}
      {which === "cancel" && (
        <CancelAppointmentDialog appointment={appointment} open={open} onClose={close} />
      )}
      {which === "no_show" && (
        <NoShowDialog appointment={appointment} open={open} onClose={close} />
      )}
    </>
  );
}
