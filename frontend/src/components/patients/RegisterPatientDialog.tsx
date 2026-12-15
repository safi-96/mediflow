"use client";

import { UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCreatePatient } from "@/lib/hooks";
import { formValuesToCreate } from "@/lib/patients/demographics";
import { patientFullName } from "@/lib/patients/format";
import { PatientDemographicsForm } from "./PatientDemographicsForm";

/** "Register new patient" button + dialog for front-desk staff. Opens the new record when saved. */
export function RegisterPatientDialog({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const create = useCreatePatient();

  return (
    <>
      <Button className={className} onClick={() => setOpen(true)}>
        <UserPlus aria-hidden />
        Register new patient
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Register new patient</DialogTitle>
            <DialogDescription>
              Creates an active patient record. Use made-up details: this is a demo.
            </DialogDescription>
          </DialogHeader>
          <PatientDemographicsForm
            variant="full"
            submitLabel="Register patient"
            onCancel={() => setOpen(false)}
            onSubmit={async (values) => {
              const patient = await create.mutateAsync(formValuesToCreate(values));
              toast.success(`${patientFullName(patient)} was registered`);
              setOpen(false);
              router.push(`/reception/patients/${patient.id}`);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
