"use client";

import { useSearchParams } from "next/navigation";
import { NewAppointmentScreen } from "./NewAppointmentScreen";

/** Reads an optional `?patientId=` so the patient page can deep-link straight into booking. */
export function ReceptionNewAppointment() {
  const patientId = useSearchParams().get("patientId") ?? undefined;
  return <NewAppointmentScreen mode="reception" patientId={patientId} />;
}
