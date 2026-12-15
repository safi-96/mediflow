"use client";

import { PageHeader } from "@/components/layout/PageHeader";
import { useAuth } from "@/lib/auth";
import { BookingWizard } from "./BookingWizard";

/** `/portal/appointments/new` (patient) and `/reception/appointments/new` (front desk). */
export function NewAppointmentScreen({
  mode,
  patientId,
}: {
  mode: "patient" | "reception";
  patientId?: string;
}) {
  const { user } = useAuth();
  return (
    <>
      <PageHeader
        eyebrow={mode === "patient" ? "Patient portal" : "Front desk"}
        title={mode === "patient" ? "Book an appointment" : "Schedule an appointment"}
        description={
          mode === "patient"
            ? "Pick a location, provider and time. You'll get a confirmation straight away."
            : "Find the patient, then choose a location, provider and time on their behalf."
        }
      />
      <div className="mx-auto max-w-4xl">
        {mode === "patient" && !user?.patientId ? null : (
          <BookingWizard
            mode={mode}
            patientId={mode === "patient" ? user?.patientId : patientId}
            listHref={mode === "patient" ? "/portal/appointments" : "/reception/appointments"}
          />
        )}
      </div>
    </>
  );
}
