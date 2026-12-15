import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  GENDER_LABELS,
  ageFromBirthDate,
  formatAddress,
  formatBirthDate,
  formatDateTime,
  patientEmail,
  patientMrn,
  patientPhone,
} from "@/lib/patients/format";
import type { Patient } from "@/types";
import { DetailsList } from "./DetailsList";

/** Read-only demographics, shared by the patient's own profile and the reception detail page. */
export function PatientDetailsView({ patient }: { patient: Patient }) {
  const age = ageFromBirthDate(patient.birthDate);
  const ec = patient.emergencyContact;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Personal</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailsList
            className="sm:grid-cols-2"
            rows={[
              { label: "First name", value: patient.name.given.join(" ") },
              { label: "Last name", value: patient.name.family },
              {
                label: "Date of birth",
                value: patient.birthDate
                  ? `${formatBirthDate(patient.birthDate)}${age !== null ? ` (${age} yrs)` : ""}`
                  : undefined,
              },
              {
                label: "Sex",
                value: patient.gender === "unknown" ? undefined : GENDER_LABELS[patient.gender],
              },
              { label: "Preferred language", value: patient.preferredLanguage },
              { label: "Medical record no.", value: patientMrn(patient) },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Contact</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailsList
            rows={[
              { label: "Phone", value: patientPhone(patient) },
              { label: "Email", value: patientEmail(patient) },
              { label: "Address", value: formatAddress(patient.address) },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Emergency contact</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailsList
            rows={[
              { label: "Name", value: ec?.name },
              { label: "Relationship", value: ec?.relationship },
              { label: "Phone", value: ec?.phone },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Record</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailsList
            rows={[
              { label: "Registered", value: formatDateTime(patient.createdAt) },
              { label: "Last updated", value: formatDateTime(patient.updatedAt) },
              {
                label: "Demographics",
                value: patient.demographicsComplete ? "Complete" : "Not completed yet",
              },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
