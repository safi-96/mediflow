import { z } from "zod";
import {
  AddressSchema,
  CodingSchema,
  ContactPointSchema,
  EmergencyContactSchema,
  HumanNameSchema,
  IdSchema,
  IdentifierSchema,
  IsoDateSchema,
  IsoDateTimeSchema,
} from "./common";
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_BYTES,
  AppointmentStatusSchema,
  ClinicalItemStatusSchema,
  DocumentStatusSchema,
  DocumentTypeSchema,
  EligibilityStatusSchema,
  EncounterStatusSchema,
  AlcoholUseSchema,
  GenderSchema,
  IntakeStatusSchema,
  MedicationStatusSchema,
  NoteStatusSchema,
  NotificationTypeSchema,
  PatientStatusSchema,
  PolicyPrioritySchema,
  RoleSchema,
  SeveritySchema,
  SmokingStatusSchema,
  UserStatusSchema,
} from "./enums";

const timestamps = {
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
};

// ---------------------------------------------------------------- users
export const UserSchema = z.object({
  id: IdSchema,
  email: z.email(),
  displayName: z.string().min(1),
  role: RoleSchema,
  status: UserStatusSchema,
  /** Set when role === "patient" */
  patientId: IdSchema.optional(),
  /** Set when role === "provider" */
  providerId: IdSchema.optional(),
  lastLoginAt: IsoDateTimeSchema.optional(),
  ...timestamps,
});
export type User = z.infer<typeof UserSchema>;

// ------------------------------------------------------------- patients (FHIR Patient-like)
export const PatientSchema = z.object({
  id: IdSchema,
  userId: IdSchema.optional(),
  identifier: z.array(IdentifierSchema).default([]),
  name: HumanNameSchema,
  birthDate: IsoDateSchema.optional(),
  gender: GenderSchema.default("unknown"),
  preferredLanguage: z.string().optional(),
  telecom: z.array(ContactPointSchema).default([]),
  address: AddressSchema.optional(),
  emergencyContact: EmergencyContactSchema.optional(),
  status: PatientStatusSchema,
  /** Whether the demographics wizard has been completed (patient self-service). */
  demographicsComplete: z.boolean().default(false),
  ...timestamps,
});
export type Patient = z.infer<typeof PatientSchema>;

// ------------------------------------------------------------- facilities
export const FacilitySchema = z.object({
  id: IdSchema,
  name: z.string().min(1),
  address: AddressSchema,
  telecom: z.array(ContactPointSchema).default([]),
  active: z.boolean().default(true),
  ...timestamps,
});
export type Facility = z.infer<typeof FacilitySchema>;

// ------------------------------------------------------------- providers (FHIR Practitioner-like)
export const WeeklySlotSchema = z.object({
  /** 0 = Sunday ... 6 = Saturday */
  dayOfWeek: z.number().int().min(0).max(6),
  /** "HH:mm" local time */
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});
export type WeeklySlot = z.infer<typeof WeeklySlotSchema>;

export const ProviderSchema = z.object({
  id: IdSchema,
  userId: IdSchema,
  name: HumanNameSchema,
  specialty: z.string().min(1),
  /** Fake license number for the demo */
  licenseNumber: z.string().min(1),
  facilityId: IdSchema,
  appointmentDurationMin: z.number().int().min(5).max(240).default(30),
  weeklyAvailability: z.array(WeeklySlotSchema).default([]),
  active: z.boolean().default(true),
  ...timestamps,
});
export type Provider = z.infer<typeof ProviderSchema>;

// ------------------------------------------------------------- appointments (FHIR Appointment-like)
export const AppointmentSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  providerId: IdSchema,
  facilityId: IdSchema,
  start: IsoDateTimeSchema,
  end: IsoDateTimeSchema,
  status: AppointmentStatusSchema,
  reason: z.string().default(""),
  cancelReason: z.string().optional(),
  createdBy: IdSchema, // user id
  ...timestamps,
});
export type Appointment = z.infer<typeof AppointmentSchema>;

// ------------------------------------------------------------- patient_documents
export const PatientDocumentSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  appointmentId: IdSchema.optional(),
  type: DocumentTypeSchema,
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
  /** Opaque key into object storage (mock: key into the in-browser blob store). */
  storageKey: z.string().min(1),
  status: DocumentStatusSchema,
  uploadedBy: IdSchema,
  uploadedAt: IsoDateTimeSchema,
  processedAt: IsoDateTimeSchema.optional(),
  /** Plain text extracted from the file (used for AI source references). */
  extractedText: z.string().optional(),
  /** Why AI processing failed, when status is "failed". */
  processingError: z.string().optional(),
  deletedAt: IsoDateTimeSchema.optional(),
});
export type PatientDocument = z.infer<typeof PatientDocumentSchema>;

// ------------------------------------------------------------- intake_forms
/** One current medication the patient reports. Free text on purpose: patients type what they know. */
export const IntakeMedicationSchema = z.object({
  name: z.string().max(120).default(""),
  dose: z.string().max(60).default(""),
  frequency: z.string().max(60).default(""),
});
export type IntakeMedication = z.infer<typeof IntakeMedicationSchema>;

export const IntakeAllergySchema = z.object({
  substance: z.string().max(120).default(""),
  reaction: z.string().max(120).default(""),
  severity: SeveritySchema.optional(),
});
export type IntakeAllergy = z.infer<typeof IntakeAllergySchema>;

/** The structured JSON a patient fills in. Everything has a default so a draft can be half empty. */
export const IntakeDataSchema = z.object({
  chiefComplaint: z.string().max(500).default(""),
  symptoms: z
    .object({
      description: z.string().max(2000).default(""),
      onset: z.string().max(120).default(""),
      /** 0 (none) to 10 (worst imaginable). */
      severity: z.number().int().min(0).max(10).optional(),
    })
    .default({ description: "", onset: "" }),
  medications: z.array(IntakeMedicationSchema).max(30).default([]),
  noMedications: z.boolean().default(false),
  allergies: z.array(IntakeAllergySchema).max(30).default([]),
  noKnownAllergies: z.boolean().default(false),
  history: z
    .object({
      medical: z.string().max(2000).default(""),
      surgical: z.string().max(2000).default(""),
      family: z.string().max(2000).default(""),
    })
    .default({ medical: "", surgical: "", family: "" }),
  social: z
    .object({
      smoking: SmokingStatusSchema.optional(),
      alcohol: AlcoholUseSchema.optional(),
      notes: z.string().max(500).default(""),
    })
    .default({ notes: "" }),
  consent: z.boolean().default(false),
});
export type IntakeData = z.infer<typeof IntakeDataSchema>;

export const IntakeFormSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  /** Set when the form was filled in for one specific visit. */
  appointmentId: IdSchema.optional(),
  status: IntakeStatusSchema,
  data: IntakeDataSchema,
  submittedAt: IsoDateTimeSchema.optional(),
  submittedBy: IdSchema.optional(),
  ...timestamps,
});
export type IntakeForm = z.infer<typeof IntakeFormSchema>;

// ------------------------------------------------------------- encounters (FHIR Encounter-like)
export const EncounterSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  providerId: IdSchema,
  appointmentId: IdSchema.optional(),
  facilityId: IdSchema,
  status: EncounterStatusSchema,
  /** FHIR class, e.g. AMB (ambulatory) */
  class: z.string().default("AMB"),
  reason: z.string().default(""),
  start: IsoDateTimeSchema,
  end: IsoDateTimeSchema.optional(),
  ...timestamps,
});
export type Encounter = z.infer<typeof EncounterSchema>;

// ------------------------------------------------------------- clinical_notes
/** Pointer from a note/AI claim back to the document text it came from. */
export const SourceRefSchema = z.object({
  /** Id of the uploaded document, or of the intake form when `kind` is "intake". */
  documentId: IdSchema,
  kind: z.enum(["document", "intake"]).default("document"),
  page: z.number().int().positive().optional(),
  /** Exact text from the source, so the UI can find and highlight it. */
  snippet: z.string(),
  /** Short human name, e.g. "Lab report" (the UI falls back to the file name). */
  label: z.string().optional(),
});
export type SourceRef = z.infer<typeof SourceRefSchema>;

export const ClinicalNoteSchema = z.object({
  id: IdSchema,
  encounterId: IdSchema,
  patientId: IdSchema,
  authorId: IdSchema, // user id (provider, or the user who triggered the AI draft)
  status: NoteStatusSchema,
  /** Amendments of an approved note create a new version. */
  version: z.number().int().positive().default(1),
  subjective: z.string().default(""),
  objective: z.string().default(""),
  assessment: z.string().default(""),
  plan: z.string().default(""),
  aiGenerated: z.boolean().default(false),
  /** Original AI draft text kept to show a diff against provider edits. */
  aiOriginal: z
    .object({
      subjective: z.string(),
      objective: z.string(),
      assessment: z.string(),
      plan: z.string(),
    })
    .optional(),
  /** Claims in the SOAP text cite these by position: "[1]" is sources[0]. */
  sources: z.array(SourceRefSchema).default([]),
  missingInformation: z.array(z.string()).default([]),
  /** Items from `missingInformation` the provider has ticked off. */
  missingResolved: z.array(z.string()).default([]),
  /** Set on an amendment: the approved version this one replaces once approved. */
  supersedes: IdSchema.optional(),
  approvedBy: IdSchema.optional(),
  approvedAt: IsoDateTimeSchema.optional(),
  ...timestamps,
});
export type ClinicalNote = z.infer<typeof ClinicalNoteSchema>;

// ------------------------------------------------------------- diagnoses (FHIR Condition-like)
export const DiagnosisSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  encounterId: IdSchema.optional(),
  /** ICD-10-CM coding */
  coding: CodingSchema,
  status: ClinicalItemStatusSchema,
  notes: z.string().optional(),
  recordedBy: IdSchema,
  ...timestamps,
});
export type Diagnosis = z.infer<typeof DiagnosisSchema>;

// ------------------------------------------------------------- medications (FHIR MedicationStatement-like)
export const MedicationSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  encounterId: IdSchema.optional(),
  name: z.string().min(1),
  dose: z.string().default(""),
  route: z.string().default("oral"),
  frequency: z.string().default(""),
  status: MedicationStatusSchema,
  startDate: IsoDateSchema.optional(),
  endDate: IsoDateSchema.optional(),
  recordedBy: IdSchema,
  ...timestamps,
});
export type Medication = z.infer<typeof MedicationSchema>;

// ------------------------------------------------------------- allergies (FHIR AllergyIntolerance-like)
export const AllergySchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  substance: z.string().min(1),
  reaction: z.string().default(""),
  severity: SeveritySchema.default("mild"),
  status: ClinicalItemStatusSchema,
  recordedBy: IdSchema,
  ...timestamps,
});
export type Allergy = z.infer<typeof AllergySchema>;

// ------------------------------------------------------------- vitals (FHIR Observation-like)
export const VitalSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  encounterId: IdSchema.optional(),
  /** LOINC coding, e.g. 8867-4 Heart rate */
  coding: CodingSchema,
  value: z.number(),
  unit: z.string(),
  recordedAt: IsoDateTimeSchema,
  recordedBy: IdSchema,
});
export type Vital = z.infer<typeof VitalSchema>;

// ------------------------------------------------------------- insurance_policies (FHIR Coverage-like)
export const InsurancePolicySchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  payerName: z.string().min(1),
  memberId: z.string().min(1),
  groupNumber: z.string().optional(),
  planType: z.string().default("PPO"),
  holderName: z.string().min(1),
  relationship: z.enum(["self", "spouse", "child", "other"]).default("self"),
  priority: PolicyPrioritySchema.default("primary"),
  effectiveDate: IsoDateSchema,
  terminationDate: IsoDateSchema.optional(),
  /** Last known coverage status from the (simulated) payer. */
  coverageStatus: EligibilityStatusSchema.default("unknown"),
  cardDocumentId: IdSchema.optional(),
  ...timestamps,
});
export type InsurancePolicy = z.infer<typeof InsurancePolicySchema>;

// ------------------------------------------------------------- eligibility_checks
export const EligibilityResponseSchema = z.object({
  status: EligibilityStatusSchema,
  planName: z.string().optional(),
  copayUsd: z.number().optional(),
  deductibleUsd: z.number().optional(),
  deductibleMetUsd: z.number().optional(),
  coinsurancePct: z.number().optional(),
  message: z.string().optional(),
  raw: z.record(z.string(), z.unknown()).optional(),
});
export type EligibilityResponse = z.infer<typeof EligibilityResponseSchema>;

export const EligibilityCheckSchema = z.object({
  id: IdSchema,
  policyId: IdSchema,
  patientId: IdSchema,
  requestedBy: IdSchema,
  requestedAt: IsoDateTimeSchema,
  serviceDate: IsoDateSchema,
  status: EligibilityStatusSchema,
  response: EligibilityResponseSchema,
  latencyMs: z.number().int().nonnegative(),
  /** Always true in this demo. */
  simulated: z.literal(true).default(true),
});
export type EligibilityCheck = z.infer<typeof EligibilityCheckSchema>;

// ------------------------------------------------------------- audit_logs
export const AuditLogSchema = z.object({
  id: IdSchema,
  timestamp: IsoDateTimeSchema,
  /** null for unauthenticated/system actions (e.g. failed login) */
  userId: IdSchema.nullable(),
  userName: z.string(),
  role: RoleSchema.nullable(),
  /** e.g. "patient.updated", "document.viewed", "note.approved" */
  action: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string(),
  /** Human-readable one-liner. Never contains full clinical text. */
  summary: z.string(),
  /** Only the fields that changed. */
  before: z.record(z.string(), z.unknown()).optional(),
  after: z.record(z.string(), z.unknown()).optional(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;

// ------------------------------------------------------------- notifications
export const NotificationSchema = z.object({
  id: IdSchema,
  userId: IdSchema,
  type: NotificationTypeSchema,
  title: z.string().min(1),
  message: z.string(),
  link: z.string().optional(),
  read: z.boolean().default(false),
  createdAt: IsoDateTimeSchema,
});
export type Notification = z.infer<typeof NotificationSchema>;

// ============================================================= create / update inputs
const omitAuto = { id: true, createdAt: true, updatedAt: true } as const;

export const PatientCreateSchema = PatientSchema.omit({
  ...omitAuto,
  userId: true,
  identifier: true,
}).extend({
  status: PatientStatusSchema.default("active"),
});
export type PatientCreate = z.input<typeof PatientCreateSchema>;
export const PatientUpdateSchema = PatientSchema.omit({ ...omitAuto, userId: true }).partial();
export type PatientUpdate = z.input<typeof PatientUpdateSchema>;

export const AppointmentCreateSchema = AppointmentSchema.omit({
  ...omitAuto,
  createdBy: true,
  status: true,
  cancelReason: true,
}).extend({
  status: AppointmentStatusSchema.default("booked"),
});
export type AppointmentCreate = z.input<typeof AppointmentCreateSchema>;

export const EncounterCreateSchema = EncounterSchema.omit({ ...omitAuto, status: true }).extend({
  status: EncounterStatusSchema.default("in_progress"),
});
export type EncounterCreate = z.input<typeof EncounterCreateSchema>;

export const ClinicalNoteCreateSchema = ClinicalNoteSchema.omit({
  ...omitAuto,
  authorId: true,
  version: true,
  approvedBy: true,
  approvedAt: true,
});
export type ClinicalNoteCreate = z.input<typeof ClinicalNoteCreateSchema>;

export const DiagnosisCreateSchema = DiagnosisSchema.omit({ ...omitAuto, recordedBy: true });
export type DiagnosisCreate = z.input<typeof DiagnosisCreateSchema>;
export const MedicationCreateSchema = MedicationSchema.omit({ ...omitAuto, recordedBy: true });
export type MedicationCreate = z.input<typeof MedicationCreateSchema>;
export const AllergyCreateSchema = AllergySchema.omit({ ...omitAuto, recordedBy: true });
export type AllergyCreate = z.input<typeof AllergyCreateSchema>;
export const VitalCreateSchema = VitalSchema.omit({ id: true, recordedBy: true });
export type VitalCreate = z.input<typeof VitalCreateSchema>;

export const InsurancePolicyCreateSchema = InsurancePolicySchema.omit({
  ...omitAuto,
  coverageStatus: true,
});
export type InsurancePolicyCreate = z.input<typeof InsurancePolicyCreateSchema>;

export const UserCreateSchema = UserSchema.omit({ ...omitAuto, lastLoginAt: true });
export type UserCreate = z.input<typeof UserCreateSchema>;

export const ProviderUpdateSchema = ProviderSchema.omit({ ...omitAuto, userId: true }).partial();
export type ProviderUpdate = z.input<typeof ProviderUpdateSchema>;

export const FacilityCreateSchema = FacilitySchema.omit(omitAuto);
export type FacilityCreate = z.input<typeof FacilityCreateSchema>;

export const IntakeSaveSchema = z.object({
  patientId: IdSchema,
  appointmentId: IdSchema.optional(),
  data: IntakeDataSchema,
});
export type IntakeSave = z.input<typeof IntakeSaveSchema>;

export const DocumentUploadSchema = z.object({
  patientId: IdSchema,
  appointmentId: IdSchema.optional(),
  type: DocumentTypeSchema,
  fileName: z.string().min(1),
  mimeType: z
    .string()
    .refine(
      (m) => (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(m),
      "Only PDF, PNG, JPG and TXT files are supported",
    ),
  sizeBytes: z
    .number()
    .int()
    .positive("The file is empty")
    .max(MAX_DOCUMENT_BYTES, "File must be 10MB or smaller"),
  /** Base64 data URL of the file (mock mode only). */
  dataUrl: z.string().min(1),
  /** Optional plain text for text-like files so the mock AI has something to read. */
  extractedText: z.string().optional(),
});
export type DocumentUpload = z.input<typeof DocumentUploadSchema>;

export const RegisterSchema = z.object({
  givenName: z.string().min(1),
  familyName: z.string().min(1),
  email: z.email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type RegisterInput = z.input<typeof RegisterSchema>;
