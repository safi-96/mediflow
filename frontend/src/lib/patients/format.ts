import { format, isValid, parseISO } from "date-fns";
import { SYSTEMS, type Patient, type PatientStatus } from "@/types";

export const patientFullName = (p: Pick<Patient, "name">) =>
  `${p.name.given.join(" ")} ${p.name.family}`.trim();

export const patientInitials = (p: Pick<Patient, "name">) =>
  `${p.name.given[0]?.[0] ?? ""}${p.name.family[0] ?? ""}`.toUpperCase();

export const patientMrn = (p: Pick<Patient, "identifier">) =>
  p.identifier.find((i) => i.system === SYSTEMS.mrn)?.value ?? p.identifier[0]?.value ?? "-";

export const patientPhone = (p: Pick<Patient, "telecom">) =>
  p.telecom.find((t) => t.system === "phone")?.value;

export const patientEmail = (p: Pick<Patient, "telecom">) =>
  p.telecom.find((t) => t.system === "email")?.value;

/** "1985-03-12" -> "Mar 12, 1985". Calendar dates are parsed as local dates (no timezone shift). */
export function formatBirthDate(iso?: string): string {
  if (!iso) return "-";
  const d = parseISO(iso);
  return isValid(d) ? format(d, "MMM d, yyyy") : iso;
}

export function ageFromBirthDate(iso?: string, today = new Date()): number | null {
  if (!iso) return null;
  const d = parseISO(iso);
  if (!isValid(d)) return null;
  let age = today.getFullYear() - d.getFullYear();
  const beforeBirthday =
    today.getMonth() < d.getMonth() ||
    (today.getMonth() === d.getMonth() && today.getDate() < d.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
}

export function formatDateTime(iso?: string): string {
  if (!iso) return "-";
  const d = parseISO(iso);
  return isValid(d) ? format(d, "MMM d, yyyy 'at' h:mm a") : iso;
}

export function formatAddress(a?: Patient["address"]): string {
  if (!a) return "";
  const cityLine = [a.city, [a.state, a.postalCode].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  return [...a.line, cityLine].filter(Boolean).join(", ");
}

export const GENDER_LABELS: Record<Patient["gender"], string> = {
  female: "Female",
  male: "Male",
  other: "Other",
  unknown: "Not specified",
};

export const PATIENT_STATUS_LABELS: Record<PatientStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
};

export const PATIENT_STATUS_HELP: Record<PatientStatus, string> = {
  active: "Can sign in, book appointments and be scheduled by staff.",
  inactive: "Record is kept, but the patient's account can no longer sign in.",
  archived: "Closed record, kept for history only. The patient's account can no longer sign in.",
};

/** How much of the profile is filled in, as a percentage plus the names of what is still missing. */
export function profileCompleteness(p: Patient): { percent: number; missing: string[] } {
  const checks: [string, boolean][] = [
    ["Date of birth", !!p.birthDate],
    ["Sex", p.gender !== "unknown"],
    ["Phone", !!patientPhone(p)],
    ["Email", !!patientEmail(p)],
    ["Address", !!p.address && (p.address.line.length > 0 || !!p.address.city)],
    ["Emergency contact", !!p.emergencyContact],
    ["Preferred language", !!p.preferredLanguage],
  ];
  const missing = checks.filter(([, ok]) => !ok).map(([label]) => label);
  return { percent: Math.round(((checks.length - missing.length) / checks.length) * 100), missing };
}
