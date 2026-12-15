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
import { useSetPatientStatus } from "@/lib/hooks";
import { PATIENT_STATUS_HELP, PATIENT_STATUS_LABELS, patientFullName } from "@/lib/patients/format";
import type { Patient, PatientStatus } from "@/types";

/** Confirm step before a patient's status changes. `target` null = closed. */
export function ChangeStatusDialog({
  patient,
  target,
  onClose,
}: {
  patient: Patient;
  target: PatientStatus | null;
  onClose: () => void;
}) {
  const setStatus = useSetPatientStatus();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function confirm() {
    if (!target) return;
    setError(null);
    setPending(true);
    try {
      await setStatus.mutateAsync({ id: patient.id, status: target });
      toast.success(`${patientFullName(patient)} is now ${PATIENT_STATUS_LABELS[target]}`);
      onClose();
    } catch (e) {
      setError(errorMessage(e, "We couldn't change the status. Please try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(o) => {
        if (!o && !pending) {
          setError(null);
          onClose();
        }
      }}
    >
      <DialogContent>
        {target && (
          <>
            <DialogHeader>
              <DialogTitle>
                Mark {patientFullName(patient)} as {PATIENT_STATUS_LABELS[target].toLowerCase()}?
              </DialogTitle>
              <DialogDescription>
                {PATIENT_STATUS_HELP[target]} This change is recorded in the audit log.
              </DialogDescription>
            </DialogHeader>
            <ErrorMessageBox message={error} />
            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button
                variant={target === "active" ? "default" : "destructive"}
                onClick={confirm}
                disabled={pending}
              >
                {pending && <Loader2 className="animate-spin" aria-hidden />}
                Mark as {PATIENT_STATUS_LABELS[target].toLowerCase()}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
