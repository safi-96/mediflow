"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorMessageBox } from "@/components/common/ErrorMessageBox";
import { errorMessage } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { formatApptRange, formatApptWhen, providerName } from "@/lib/appointments/format";
import {
  useDirectory,
  usePatient,
  useRescheduleAppointment,
  useSetAppointmentStatus,
} from "@/lib/hooks";
import { patientFullName } from "@/lib/patients/format";
import type { Appointment } from "@/types";
import { SlotPicker, type PickedSlot } from "./SlotPicker";

interface DialogProps {
  appointment: Appointment;
  open: boolean;
  onClose: () => void;
}

function useSummary(a: Appointment) {
  const dir = useDirectory();
  const patient = usePatient(a.patientId);
  const provider = dir.providerById.get(a.providerId);
  const who = patient.data ? patientFullName(patient.data) : "this patient";
  return { provider, who, text: `${formatApptWhen(a)} with ${providerName(provider)}` };
}

/** Cancel with an optional reason. Frees the slot and notifies everyone involved. */
export function CancelAppointmentDialog({ appointment, open, onClose }: DialogProps) {
  const { text, who } = useSummary(appointment);
  const setStatus = useSetAppointmentStatus();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();

  async function confirm() {
    setError(undefined);
    try {
      await setStatus.mutateAsync({
        id: appointment.id,
        status: "cancelled",
        reason: reason.trim() || undefined,
      });
      toast.success("Appointment cancelled");
      setReason("");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !setStatus.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this appointment?</DialogTitle>
          <DialogDescription>
            {who}, {text}. The time will open up for other people, and everyone involved gets a
            notification.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <label htmlFor="cancel-reason" className="text-sm font-medium">
            Reason <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="cancel-reason"
            rows={3}
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Feeling better, schedule conflict…"
            className="rounded-xl bg-white/80 p-3"
          />
        </div>
        <ErrorMessageBox message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={setStatus.isPending}>
            Keep appointment
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={setStatus.isPending}>
            {setStatus.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Cancel appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Confirm marking a patient as a no-show. */
export function NoShowDialog({ appointment, open, onClose }: DialogProps) {
  const { text, who } = useSummary(appointment);
  const setStatus = useSetAppointmentStatus();
  const [error, setError] = useState<string>();

  async function confirm() {
    setError(undefined);
    try {
      await setStatus.mutateAsync({ id: appointment.id, status: "no_show" });
      toast.success("Marked as no-show");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !setStatus.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark as no-show?</DialogTitle>
          <DialogDescription>
            {who} did not attend {text}. This closes the appointment and is recorded in the audit
            log.
          </DialogDescription>
        </DialogHeader>
        <ErrorMessageBox message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={setStatus.isPending}>
            Not yet
          </Button>
          <Button onClick={confirm} disabled={setStatus.isPending}>
            {setStatus.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Mark no-show
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Move an appointment to another open slot of the same provider (reuses the booking slot picker). */
export function RescheduleDialog({ appointment, open, onClose }: DialogProps) {
  const dir = useDirectory();
  const provider = dir.providerById.get(appointment.providerId);
  const reschedule = useRescheduleAppointment();
  const [date, setDate] = useState<string>();
  const [slot, setSlot] = useState<PickedSlot | null>(null);
  const [error, setError] = useState<string>();

  function close() {
    if (reschedule.isPending) return;
    setError(undefined);
    onClose();
  }

  async function confirm() {
    if (!slot) return;
    setError(undefined);
    try {
      await reschedule.mutateAsync({ id: appointment.id, ...slot });
      toast.success("Appointment rescheduled");
      setSlot(null);
      setDate(undefined);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSlot(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Reschedule appointment</DialogTitle>
          <DialogDescription>
            Currently {formatApptWhen(appointment)} ({formatApptRange(appointment)}) with{" "}
            {providerName(provider)}. Choose a new time.
          </DialogDescription>
        </DialogHeader>
        {provider ? (
          <SlotPicker
            provider={provider}
            date={date}
            onDateChange={setDate}
            value={slot}
            onChange={setSlot}
          />
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading provider…</p>
        )}
        <ErrorMessageBox message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={reschedule.isPending}>
            Keep current time
          </Button>
          <Button onClick={confirm} disabled={!slot || reschedule.isPending}>
            {reschedule.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Confirm new time
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
