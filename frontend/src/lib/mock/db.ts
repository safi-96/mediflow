import type {
  Allergy,
  ExtractionResult,
  Appointment,
  AuditLog,
  ClinicalNote,
  Diagnosis,
  EligibilityCheck,
  Encounter,
  Facility,
  InsurancePolicy,
  IntakeForm,
  Medication,
  Notification,
  Patient,
  PatientDocument,
  Provider,
  User,
  Vital,
} from "@/types";

/** Shape of the whole in-memory / localStorage-persisted mock database. One array per entity. */
export interface Db {
  /** Bump when the seed shape changes so stale localStorage is re-seeded. */
  version: number;
  session: { userId: string } | null;
  users: User[];
  patients: Patient[];
  providers: Provider[];
  facilities: Facility[];
  appointments: Appointment[];
  documents: PatientDocument[];
  intakes: IntakeForm[];
  /** AI extraction output, one per processed document (a DRAFT until a provider reviews it). */
  extractions: ExtractionResult[];
  encounters: Encounter[];
  notes: ClinicalNote[];
  diagnoses: Diagnosis[];
  medications: Medication[];
  allergies: Allergy[];
  vitals: Vital[];
  insurancePolicies: InsurancePolicy[];
  eligibilityChecks: EligibilityCheck[];
  auditLogs: AuditLog[];
  notifications: Notification[];
}

export const DB_VERSION = 1;
