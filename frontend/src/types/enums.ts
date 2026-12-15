import { z } from "zod";

/** Enums are Zod enums so the same definition drives runtime validation and TS types. */

export const RoleSchema = z.enum(["patient", "provider", "receptionist", "admin"]);
export type Role = z.infer<typeof RoleSchema>;

export const UserStatusSchema = z.enum(["active", "inactive"]);
export type UserStatus = z.infer<typeof UserStatusSchema>;

export const PatientStatusSchema = z.enum(["active", "inactive", "archived"]);
export type PatientStatus = z.infer<typeof PatientStatusSchema>;

export const AppointmentStatusSchema = z.enum([
  "requested",
  "booked",
  "checked_in",
  "completed",
  "cancelled",
  "no_show",
]);
export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

/** Statuses that occupy a provider's time slot. */
export const SLOT_BLOCKING_STATUSES: AppointmentStatus[] = ["requested", "booked", "checked_in"];

export const NoteStatusSchema = z.enum(["ai_draft", "provider_edited", "approved"]);
export type NoteStatus = z.infer<typeof NoteStatusSchema>;

export const EligibilityStatusSchema = z.enum(["active", "inactive", "unknown"]);
export type EligibilityStatus = z.infer<typeof EligibilityStatusSchema>;

// FHIR-ish administrative gender
export const GenderSchema = z.enum(["male", "female", "other", "unknown"]);
export type Gender = z.infer<typeof GenderSchema>;

// FHIR Encounter.status (subset)
export const EncounterStatusSchema = z.enum(["planned", "in_progress", "finished", "cancelled"]);
export type EncounterStatus = z.infer<typeof EncounterStatusSchema>;

export const DocumentTypeSchema = z.enum([
  "lab_report",
  "referral_letter",
  "prescription",
  "insurance_card",
  "other",
]);
export type DocumentType = z.infer<typeof DocumentTypeSchema>;

/** Files a patient may upload (checked by the form and again by the API). */
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
] as const;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export const DocumentStatusSchema = z.enum(["uploaded", "processing", "processed", "failed"]);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

export const ClinicalItemStatusSchema = z.enum(["active", "inactive"]);
export type ClinicalItemStatus = z.infer<typeof ClinicalItemStatusSchema>;

export const IntakeStatusSchema = z.enum(["draft", "submitted"]);
export type IntakeStatus = z.infer<typeof IntakeStatusSchema>;

export const SmokingStatusSchema = z.enum(["never", "former", "current"]);
export type SmokingStatus = z.infer<typeof SmokingStatusSchema>;

export const AlcoholUseSchema = z.enum(["none", "occasional", "moderate", "heavy"]);
export type AlcoholUse = z.infer<typeof AlcoholUseSchema>;

export const MedicationStatusSchema = z.enum(["active", "stopped"]);
export type MedicationStatus = z.infer<typeof MedicationStatusSchema>;

export const SeveritySchema = z.enum(["mild", "moderate", "severe"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const PolicyPrioritySchema = z.enum(["primary", "secondary"]);
export type PolicyPriority = z.infer<typeof PolicyPrioritySchema>;

export const NotificationTypeSchema = z.enum([
  "appointment_booked",
  "appointment_rescheduled",
  "appointment_cancelled",
  "appointment_status_changed",
  "intake_submitted",
  "document_processed",
  "note_ready_for_review",
  "eligibility_checked",
  "system",
]);
export type NotificationType = z.infer<typeof NotificationTypeSchema>;
