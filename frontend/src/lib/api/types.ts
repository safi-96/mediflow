import type {
  Allergy,
  AllergyCreate,
  Appointment,
  AppointmentCreate,
  AppointmentStatus,
  AuditLog,
  ClinicalNote,
  ClinicalNoteCreate,
  Diagnosis,
  DiagnosisCreate,
  DocumentUpload,
  EligibilityCheck,
  Encounter,
  EncounterCreate,
  IntakeForm,
  IntakeSave,
  EncounterStatus,
  ExtractionResult,
  Facility,
  FacilityCreate,
  InsurancePolicy,
  InsurancePolicyCreate,
  Medication,
  MedicationCreate,
  Notification,
  NoteDraft,
  Patient,
  PatientCreate,
  PatientDocument,
  PatientStatus,
  PatientUpdate,
  Provider,
  ProviderUpdate,
  RegisterInput,
  Role,
  User,
  UserCreate,
  Vital,
  VitalCreate,
} from "@/types";

export interface DocumentContent {
  fileName: string;
  mimeType: string;
  dataUrl: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PatientQuery {
  /** Every word must match name, email, MRN, birth date or phone digits */
  search?: string;
  /** Exact date of birth, YYYY-MM-DD */
  birthDate?: string;
  status?: PatientStatus;
  page?: number;
  pageSize?: number;
}

export interface AppointmentFilter {
  patientId?: string;
  providerId?: string;
  facilityId?: string;
  status?: AppointmentStatus | AppointmentStatus[];
  /** ISO range on appointment start (inclusive) */
  from?: string;
  to?: string;
}

export interface Slot {
  start: string;
  end: string;
  available: boolean;
}

export interface AuditQuery {
  userId?: string;
  role?: Role;
  action?: string;
  entityType?: string;
  entityId?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface UserQuery {
  role?: Role;
  status?: User["status"];
  search?: string;
}

export interface NoteContentPatch {
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  missingInformation?: string[];
  /** Items of `missingInformation` the provider has ticked off. */
  missingResolved?: string[];
}

/** CRUD-ish group shared by diagnoses / medications / allergies (no hard delete: set status instead). */
export interface ClinicalListApi<T, C, S extends string> {
  list(patientId: string): Promise<T[]>;
  create(input: C): Promise<T>;
  update(id: string, patch: Partial<C>): Promise<T>;
  setStatus(id: string, status: S): Promise<T>;
}

/**
 * The single contract between the UI and any data source.
 * `mockApi` implements it in-browser (now); `httpApi` will implement it against FastAPI (Phase 4).
 * Keep request/response shapes identical to the Zod schemas in `@/types`.
 */
export interface ApiClient {
  auth: {
    login(input: { email: string; password: string }): Promise<User>;
    register(input: RegisterInput): Promise<User>;
    logout(): Promise<void>;
    me(): Promise<User | null>;
  };
  patients: {
    list(query?: PatientQuery): Promise<Page<Patient>>;
    get(id: string): Promise<Patient>;
    create(input: PatientCreate): Promise<Patient>;
    update(id: string, patch: PatientUpdate): Promise<Patient>;
    setStatus(id: string, status: PatientStatus): Promise<Patient>;
  };
  appointments: {
    list(filter?: AppointmentFilter): Promise<Appointment[]>;
    get(id: string): Promise<Appointment>;
    /** All slots for a provider on a local date (YYYY-MM-DD), with availability flags. */
    getSlots(providerId: string, date: string): Promise<Slot[]>;
    create(input: AppointmentCreate): Promise<Appointment>;
    reschedule(id: string, input: { start: string; end: string }): Promise<Appointment>;
    setStatus(id: string, status: AppointmentStatus, reason?: string): Promise<Appointment>;
  };
  documents: {
    list(patientId: string): Promise<PatientDocument[]>;
    get(id: string): Promise<PatientDocument>;
    upload(input: DocumentUpload): Promise<PatientDocument>;
    /** Open the file for on-screen preview. Audited as `document.viewed`. */
    view(id: string): Promise<DocumentContent>;
    /** Save the file to disk. Audited as `document.downloaded`. */
    download(id: string): Promise<DocumentContent>;
    remove(id: string): Promise<void>;
  };
  intake: {
    /** The patient's form for one visit (or the general form when no appointment). Null if none yet. */
    get(query: { patientId: string; appointmentId?: string }): Promise<IntakeForm | null>;
    /** All of a patient's forms, newest first. Providers only ever see submitted forms. */
    list(patientId: string): Promise<IntakeForm[]>;
    /** Autosave. Creates the draft on first call; rejects once the form has been submitted. */
    saveDraft(input: IntakeSave): Promise<IntakeForm>;
    /** Validate, save and lock the form. Notifies the provider of a linked appointment. */
    submit(input: IntakeSave): Promise<IntakeForm>;
  };
  encounters: {
    list(filter?: {
      patientId?: string;
      providerId?: string;
      status?: EncounterStatus;
    }): Promise<Encounter[]>;
    get(id: string): Promise<Encounter>;
    create(input: EncounterCreate): Promise<Encounter>;
    finish(id: string): Promise<Encounter>;
    /**
     * The encounter a note belongs to: the one for this appointment (or an open ad-hoc one for the
     * patient), created if needed. Providers only.
     */
    ensure(input: { patientId: string; appointmentId?: string }): Promise<Encounter>;
  };
  notes: {
    listByEncounter(encounterId: string): Promise<ClinicalNote[]>;
    listByPatient(patientId: string): Promise<ClinicalNote[]>;
    get(id: string): Promise<ClinicalNote>;
    create(input: ClinicalNoteCreate): Promise<ClinicalNote>;
    /** Edits content of an unapproved note. Moves ai_draft -> provider_edited. Fails if approved. */
    update(id: string, patch: NoteContentPatch): Promise<ClinicalNote>;
    /** Provider approval. Only providers; the note becomes immutable. */
    approve(id: string): Promise<ClinicalNote>;
    /** "I reviewed it": moves an unchanged AI draft to provider_edited. Needed before approval. */
    markEdited(id: string): Promise<ClinicalNote>;
    /** Start a new version of an APPROVED note. The approved version stays in the record until the new one is approved. */
    amend(id: string): Promise<ClinicalNote>;
  };
  clinical: {
    diagnoses: ClinicalListApi<Diagnosis, DiagnosisCreate, Diagnosis["status"]>;
    medications: ClinicalListApi<Medication, MedicationCreate, Medication["status"]>;
    allergies: ClinicalListApi<Allergy, AllergyCreate, Allergy["status"]>;
    vitals: {
      list(patientId: string): Promise<Vital[]>;
      create(input: VitalCreate): Promise<Vital>;
    };
  };
  insurance: {
    list(patientId: string): Promise<InsurancePolicy[]>;
    get(id: string): Promise<InsurancePolicy>;
    create(input: InsurancePolicyCreate): Promise<InsurancePolicy>;
    update(id: string, patch: Partial<InsurancePolicyCreate>): Promise<InsurancePolicy>;
  };
  eligibility: {
    /** SIMULATED payer check. Records an eligibility_checks row and updates policy.coverageStatus. */
    check(policyId: string): Promise<EligibilityCheck>;
    history(filter?: { policyId?: string; patientId?: string }): Promise<EligibilityCheck[]>;
  };
  audit: {
    list(query?: AuditQuery): Promise<Page<AuditLog>>;
  };
  notifications: {
    /** Notifications of the current user, newest first. */
    list(): Promise<Notification[]>;
    markRead(id: string): Promise<Notification>;
    markAllRead(): Promise<void>;
  };
  users: {
    list(query?: UserQuery): Promise<User[]>;
    create(input: UserCreate): Promise<User>;
    update(id: string, patch: Partial<Pick<User, "displayName" | "email" | "role">>): Promise<User>;
    setStatus(id: string, status: User["status"]): Promise<User>;
  };
  providers: {
    list(): Promise<Provider[]>;
    get(id: string): Promise<Provider>;
    update(id: string, patch: ProviderUpdate): Promise<Provider>;
  };
  facilities: {
    list(): Promise<Facility[]>;
    create(input: FacilityCreate): Promise<Facility>;
  };
  ai: {
    /** Extract structured info from an uploaded document. Result is a DRAFT, never an approved record. */
    processDocument(documentId: string): Promise<ExtractionResult>;
    /** Stored extraction for one document (the patient who owns it, or a provider). Null if not processed. */
    getExtraction(documentId: string): Promise<ExtractionResult | null>;
    /** All extractions for a patient's documents. Providers only; the read is audited. */
    listExtractions(patientId: string): Promise<ExtractionResult[]>;
    /** Generate a SOAP-style note draft (status ai_draft). Needs provider review + approval. */
    generateNoteDraft(input: { patientId: string; appointmentId?: string }): Promise<NoteDraft>;
  };
}
