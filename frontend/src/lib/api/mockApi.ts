import { z } from "zod";
import {
  AllergyCreateSchema,
  AppointmentCreateSchema,
  ClinicalNoteCreateSchema,
  DiagnosisCreateSchema,
  DocumentUploadSchema,
  IntakeSaveSchema,
  EncounterCreateSchema,
  FacilityCreateSchema,
  InsurancePolicyCreateSchema,
  MedicationCreateSchema,
  PatientCreateSchema,
  PatientUpdateSchema,
  ProviderUpdateSchema,
  RegisterSchema,
  SLOT_BLOCKING_STATUSES,
  SYSTEMS,
  UserCreateSchema,
  VitalCreateSchema,
} from "@/types";
import { format } from "date-fns";
import type {
  Appointment,
  AppointmentStatus,
  EligibilityCheck,
  EligibilityResponse,
  IntakeForm,
  Notification,
  NotificationType,
  Patient,
  User,
} from "@/types";
import {
  actorFromSession,
  changedFields,
  recordAudit,
  type Actor,
  type AuditInput,
} from "@/lib/mock/audit";
import type { Db } from "@/lib/mock/db";
import { newId } from "@/lib/mock/ids";
import { mockStore, type MockStore } from "@/lib/mock/store";
import { generateSlots, validateWeeklyAvailability } from "@/lib/appointments/slots";
import { extractFromText } from "@/lib/ai/extract";
import { buildNoteDraft } from "@/lib/ai/noteDraft";
import { buildPatientSummary } from "@/lib/ai/summary";
import { normalizeIntake, validateForSubmit } from "@/lib/intake/intake";
import { can, type Permission } from "@/lib/rbac";
import { ApiError } from "./errors";
import type { ApiClient, ClinicalListApi, Page } from "./types";

export interface MockApiOptions {
  store?: MockStore;
  /** Artificial network latency so loading states are real. Use 0 in tests. */
  latencyMs?: number;
  /** Extra delay for the simulated payer call (the demo wants ~1-2s). */
  eligibilityDelayMs?: number;
  /** How long the mock AI "thinks" while reading a document. Use 0 in tests. */
  aiDelayMs?: number;
  now?: () => Date;
}

// ---------------------------------------------------------------- generic helpers
function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (!r.success) {
    const msg = r.error.issues
      .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
      .join("; ");
    throw new ApiError("validation", msg, r.error.issues);
  }
  return r.data;
}

/**
 * Zod 4 applies `.default()` even inside `.partial()`, so a parsed partial would silently reset
 * untouched fields. For updates, only keep keys the caller actually sent.
 */
function onlyProvided<T extends object>(parsed: T, raw: object): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(raw) as (keyof T)[]) {
    if ((raw as Record<string, unknown>)[key as string] !== undefined && key in parsed)
      out[key] = parsed[key];
  }
  return out;
}

function must<T extends { id: string }>(list: T[], id: string, label: string): T {
  const found = list.find((x) => x.id === id);
  if (!found) throw new ApiError("not_found", `${label} not found`);
  return found;
}

function paginate<T>(items: T[], page = 1, pageSize = 20): Page<T> {
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize };
}

const fullName = (p: Patient) => `${p.name.given.join(" ")} ${p.name.family}`;
const contains = (haystack: string, needle: string) =>
  haystack.toLowerCase().includes(needle.toLowerCase());
/** Optional patient fields a caller may clear by passing `undefined`. */
const CLEARABLE_PATIENT_FIELDS = ["preferredLanguage", "address", "emergencyContact"] as const;
const digitsOnly = (v: string) => v.replace(/\D/g, "");

/**
 * Patient search: every word typed must match the name, email, MRN or birth date, or (when it has
 * 3+ digits) the digits of a phone number, so "555 0102" finds "555-0102".
 */
function matchesPatientSearch(p: Patient, needle: string): boolean {
  const text = [
    fullName(p),
    p.name.family,
    p.birthDate ?? "",
    ...p.identifier.map((i) => i.value),
    ...p.telecom.filter((t) => t.system === "email").map((t) => t.value),
  ].join(" ");
  const phones = p.telecom.filter((t) => t.system !== "email").map((t) => digitsOnly(t.value));
  const tokens = needle.split(/\s+/).filter(Boolean);
  const wholeDigits = digitsOnly(needle);
  // "555 0102" is one phone number typed with a space, so also try the whole input as digits.
  if (wholeDigits.length >= 3 && /^[\d\s().+-]+$/.test(needle))
    if (phones.some((ph) => ph.includes(wholeDigits))) return true;
  return tokens.every((t) => {
    if (contains(text, t)) return true;
    const d = digitsOnly(t);
    return d.length >= 3 && phones.some((ph) => ph.includes(d));
  });
}

const SOAP_FIELDS = ["subjective", "objective", "assessment", "plan"] as const;

const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  requested: ["booked", "cancelled"],
  booked: ["checked_in", "cancelled", "no_show", "completed"],
  checked_in: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  no_show: [],
};

/** SIMULATED payer rules: last digit of the member id decides the outcome. */
export function simulateEligibility(memberId: string): EligibilityResponse {
  const digit = Number(memberId.replace(/\D/g, "").slice(-1));
  if (digit <= 6) {
    return {
      status: "active",
      planName: "Simulated Standard Plan",
      copayUsd: 20 + digit * 5,
      deductibleUsd: 1500,
      deductibleMetUsd: digit * 150,
      coinsurancePct: 20,
      message: "Simulated payer response: coverage active",
    };
  }
  if (digit <= 8)
    return { status: "inactive", message: "Simulated payer response: coverage terminated" };
  return { status: "unknown", message: "Simulated payer response: member not found" };
}

// ---------------------------------------------------------------- the mock api
export function createMockApi(opts: MockApiOptions = {}): ApiClient {
  const store = opts.store ?? mockStore;
  const latency = opts.latencyMs ?? 150;
  const eligibilityDelay = opts.eligibilityDelayMs ?? 1200;
  const aiDelay = opts.aiDelayMs ?? 1500;
  const now = opts.now ?? (() => new Date());

  const wait = (ms: number) =>
    ms > 0 ? new Promise<void>((r) => setTimeout(r, ms)) : Promise.resolve();
  async function run<T>(fn: () => T, extraDelay = 0): Promise<T> {
    await wait(latency + extraDelay);
    return fn();
  }

  const requireActor = (db: Db): Actor => {
    const a = actorFromSession(db);
    if (!a || !a.id) throw new ApiError("unauthorized", "You must be logged in");
    return a;
  };
  const audit = (db: Db, input: AuditInput) => recordAudit(db, actorFromSession(db), input, now());
  const stamp = () => now().toISOString();

  /** Logged in AND the role holds `permission` (same matrix the UI uses, see lib/rbac). */
  const requirePermission = (db: Db, permission: Permission, message?: string): Actor => {
    const a = requireActor(db);
    if (!a.role || !can(a.role, permission))
      throw new ApiError("forbidden", message ?? "You do not have permission to do that");
    return a;
  };
  /** The patient record that belongs to the logged-in patient user, if any. */
  const ownPatientId = (db: Db): string | undefined =>
    db.users.find((u) => u.id === db.session?.userId)?.patientId;

  function notify(
    db: Db,
    userId: string | undefined,
    type: NotificationType,
    title: string,
    message: string,
    link?: string,
  ) {
    if (!userId) return;
    const n: Notification = {
      id: newId("ntf"),
      userId,
      type,
      title,
      message,
      read: false,
      ...(link ? { link } : {}),
      createdAt: stamp(),
    };
    db.notifications.push(n);
  }

  function hasConflict(db: Db, providerId: string, start: string, end: string, ignoreId?: string) {
    const s = Date.parse(start);
    const e = Date.parse(end);
    return db.appointments.some(
      (a) =>
        a.providerId === providerId &&
        a.id !== ignoreId &&
        SLOT_BLOCKING_STATUSES.includes(a.status) &&
        Date.parse(a.start) < e &&
        Date.parse(a.end) > s,
    );
  }

  /** Where a notification link should lead for each role. */
  const APPOINTMENTS_HOME: Record<string, string> = {
    patient: "/portal/appointments",
    provider: "/provider/appointments",
    receptionist: "/reception/appointments",
    admin: "/admin/audit",
  };

  /**
   * One notification record per involved party: the patient, the provider and whoever made the
   * change (so a receptionist also gets a confirmation in their bell). De-duplicated by user.
   */
  function notifyAppointment(
    db: Db,
    appt: Appointment,
    type: NotificationType,
    title: string,
    message: string,
  ) {
    const patient = db.patients.find((p) => p.id === appt.patientId);
    const provider = db.providers.find((p) => p.id === appt.providerId);
    const recipients = new Set(
      [patient?.userId, provider?.userId, db.session?.userId].filter((x): x is string => !!x),
    );
    for (const userId of recipients) {
      const role = db.users.find((u) => u.id === userId)?.role ?? "patient";
      notify(db, userId, type, title, message, APPOINTMENTS_HOME[role]);
    }
  }

  const providerLabel = (db: Db, id: string) => {
    const p = db.providers.find((x) => x.id === id);
    return p
      ? `${p.name.prefix ? `${p.name.prefix} ` : ""}${p.name.given.join(" ")} ${p.name.family}`
      : "provider";
  };
  const describeAppointment = (db: Db, appt: Appointment, startIso = appt.start) => {
    const patient = db.patients.find((p) => p.id === appt.patientId);
    return `${patient ? fullName(patient) : "Patient"} with ${providerLabel(db, appt.providerId)}, ${format(new Date(startIso), "EEE MMM d 'at' h:mm a")}`;
  };

  /** Must be one of the provider's real working-hour windows, and still in the future. */
  function assertBookableWindow(db: Db, providerId: string, start: string, end: string) {
    const prov = must(db.providers, providerId, "Provider");
    if (Date.parse(end) <= Date.parse(start))
      throw new ApiError("validation", "end must be after start");
    if (Date.parse(start) <= now().getTime())
      throw new ApiError("validation", "Choose a time in the future");
    const s = new Date(start);
    const key = `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, "0")}-${String(s.getDate()).padStart(2, "0")}`;
    const ok = generateSlots(prov, key).some(
      (w) => Date.parse(w.start) === Date.parse(start) && Date.parse(w.end) === Date.parse(end),
    );
    if (!ok) throw new ApiError("validation", "That time is outside the provider's working hours");
  }

  /** May the logged-in user act on this appointment? Patients: own. Providers: own schedule. */
  function assertCanTouch(db: Db, appt: Appointment, actor: Actor, verb: string): void {
    if (actor.role === "receptionist") return;
    if (actor.role === "patient" && appt.patientId === ownPatientId(db)) return;
    if (
      actor.role === "provider" &&
      appt.providerId === db.users.find((u) => u.id === actor.id)?.providerId
    )
      return;
    throw new ApiError("forbidden", `You cannot ${verb} this appointment`);
  }

  // ---- documents & intake helpers
  /** Patients: their own files only. Providers and reception: read-only. Admins: no access. */
  function assertDocumentAccess(db: Db, patientId: string, mode: "read" | "write"): Actor {
    const actor = requireActor(db);
    if (actor.role === "patient") {
      requirePermission(db, mode === "read" ? "document.view_own" : "document.upload_own");
      if (patientId !== ownPatientId(db))
        throw new ApiError("forbidden", "You can only use your own documents");
      return actor;
    }
    if (mode === "write")
      throw new ApiError("forbidden", "Only patients can upload or delete their documents");
    requirePermission(db, "document.view_patient", "You do not have access to patient documents");
    return actor;
  }

  /** Sensitive read: open or save the file. Writes the audit event, then returns the contents. */
  async function readDocumentFile(id: string, verb: "viewed" | "downloaded") {
    const doc = await run(() =>
      store.transact((db) => {
        const d = must(db.documents, id, "Document");
        if (d.deletedAt) throw new ApiError("not_found", "Document not found");
        assertDocumentAccess(db, d.patientId, "read");
        audit(db, {
          action: `document.${verb}`,
          entityType: "patient_document",
          entityId: id,
          summary: `Document ${verb} (${d.fileName})`,
        });
        return d;
      }),
    );
    const dataUrl = await store.getBlob(doc.storageKey);
    if (!dataUrl)
      throw new ApiError("not_found", "File content is no longer available in this browser");
    return { fileName: doc.fileName, mimeType: doc.mimeType, dataUrl };
  }

  function assertIntakeAccess(db: Db, patientId: string): Actor {
    const actor = requireActor(db);
    if (actor.role === "patient") {
      requirePermission(db, "intake.complete_own");
      if (patientId !== ownPatientId(db))
        throw new ApiError("forbidden", "You can only use your own intake form");
      return actor;
    }
    requirePermission(db, "intake.view", "You do not have access to intake forms");
    must(db.patients, patientId, "Patient");
    return actor;
  }
  const findIntake = (db: Db, patientId: string, appointmentId?: string) =>
    db.intakes.find(
      (f) =>
        f.patientId === patientId &&
        (f.appointmentId ?? undefined) === (appointmentId ?? undefined),
    ) ?? null;
  const auditIntakeViewed = (db: Db, patientId: string, count: number) =>
    audit(db, {
      action: "intake.viewed",
      entityType: "patient",
      entityId: patientId,
      summary: `Intake forms viewed (${count})`,
    });

  /** Autosave (`final: false`) or submit-and-lock (`final: true`). */
  function saveIntake(
    db: Db,
    input: z.output<typeof IntakeSaveSchema>,
    final: boolean,
  ): IntakeForm {
    const actor = assertIntakeAccess(db, input.patientId);
    if (actor.role !== "patient") throw new ApiError("forbidden", "Only patients fill in intake");
    if (input.appointmentId) {
      const appt = must(db.appointments, input.appointmentId, "Appointment");
      if (appt.patientId !== input.patientId)
        throw new ApiError("forbidden", "That appointment belongs to another patient");
      if (!SLOT_BLOCKING_STATUSES.includes(appt.status))
        throw new ApiError("conflict", "That appointment is no longer active");
    }
    const existing = findIntake(db, input.patientId, input.appointmentId);
    if (existing?.status === "submitted")
      throw new ApiError("conflict", "This intake form was already submitted and is locked");

    const data = final ? normalizeIntake(input.data) : input.data;
    if (final) {
      const issues = validateForSubmit(data);
      if (issues.length)
        throw new ApiError(
          "validation",
          issues.map((i) => i.message).join("; "),
          issues.map((i) => ({ path: i.path.split("."), message: i.message })),
        );
    }

    const ts = stamp();
    const form: IntakeForm = existing ?? {
      id: newId("int"),
      patientId: input.patientId,
      ...(input.appointmentId ? { appointmentId: input.appointmentId } : {}),
      status: "draft",
      data,
      createdAt: ts,
      updatedAt: ts,
    };
    if (!existing) {
      db.intakes.push(form);
      audit(db, {
        action: "intake.created",
        entityType: "intake_form",
        entityId: form.id,
        summary: "Intake form started",
      });
    }
    const target = existing ? must(db.intakes, existing.id, "Intake form") : form;
    target.data = data;
    target.updatedAt = ts;
    if (final) {
      target.status = "submitted";
      target.submittedAt = ts;
      target.submittedBy = actor.id!;
      audit(db, {
        action: "intake.submitted",
        entityType: "intake_form",
        entityId: target.id,
        summary: "Intake form submitted and locked",
      });
      const patient = must(db.patients, input.patientId, "Patient");
      const appt = input.appointmentId
        ? db.appointments.find((a) => a.id === input.appointmentId)
        : undefined;
      notify(
        db,
        patient.userId,
        "intake_submitted",
        "Intake form submitted",
        "Thanks! Your care team can now see your answers.",
        "/portal/intake",
      );
      const providerUserId = appt
        ? db.providers.find((p) => p.id === appt.providerId)?.userId
        : undefined;
      notify(
        db,
        providerUserId,
        "intake_submitted",
        "Intake form received",
        `${fullName(patient)} submitted an intake form${appt ? ` for ${format(new Date(appt.start), "EEE MMM d 'at' h:mm a")}` : ""}`,
        `/provider/patients/${patient.id}?tab=intake`,
      );
    }
    return target;
  }

  // ---- AI helpers
  const providerIdOf = (db: Db, actor: Actor) =>
    db.users.find((u) => u.id === actor.id)?.providerId;

  /** The patient who owns the document, or a provider. Nobody else sees AI output. */
  function assertExtractionAccess(db: Db, patientId: string): Actor {
    const actor = requireActor(db);
    if (actor.role === "patient") {
      requirePermission(db, "document.view_own");
      if (patientId !== ownPatientId(db))
        throw new ApiError("forbidden", "You can only see AI results for your own documents");
      return actor;
    }
    return requirePermission(db, "ai.view_summary", "You do not have access to AI results");
  }

  // ---- generic factory for diagnoses / medications / allergies
  type ListKey = "diagnoses" | "medications" | "allergies";
  type Row = {
    id: string;
    patientId: string;
    status: string;
    recordedBy: string;
    createdAt: string;
    updatedAt: string;
  };
  function clinicalList<T, C, S extends string>(
    key: ListKey,
    label: string,
    action: string,
    schema: z.ZodObject,
  ): ClinicalListApi<T, C, S> {
    const rows = (db: Db) => db[key] as unknown as Row[];
    return {
      list: (patientId) =>
        run(() =>
          store.query(
            (db) => rows(db as Db).filter((r) => r.patientId === patientId) as unknown as T[],
          ),
        ),
      create: (input) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            const data = parse(schema, input) as Record<string, unknown>;
            must(db.patients, data.patientId as string, "Patient");
            const row = {
              ...data,
              id: newId(action),
              recordedBy: actor.id!,
              createdAt: stamp(),
              updatedAt: stamp(),
            } as unknown as Row;
            rows(db).push(row);
            audit(db, {
              action: `${action}.created`,
              entityType: label,
              entityId: row.id,
              summary: `${label} added`,
            });
            return row as unknown as T;
          }),
        ),
      update: (id, patch) =>
        run(() =>
          store.transact((db) => {
            requireActor(db);
            const row = must(rows(db), id, label);
            const before = { ...row };
            const parsed = onlyProvided(parse(schema.partial(), patch) as object, patch as object);
            Object.assign(row, parsed, { updatedAt: stamp() });
            const diff = changedFields(before, row);
            audit(db, {
              action: `${action}.updated`,
              entityType: label,
              entityId: id,
              summary: `${label} updated`,
              ...(diff ?? {}),
            });
            return row as unknown as T;
          }),
        ),
      setStatus: (id, status) =>
        run(() =>
          store.transact((db) => {
            requireActor(db);
            const row = must(rows(db), id, label);
            const prev = row.status;
            row.status = status;
            row.updatedAt = stamp();
            audit(db, {
              action: `${action}.status_changed`,
              entityType: label,
              entityId: id,
              summary: `${label} marked ${status}`,
              before: { status: prev },
              after: { status },
            });
            return row as unknown as T;
          }),
        ),
    };
  }

  // ================================================================= API
  const api: ApiClient = {
    // -------------------------------------------------------------- auth
    auth: {
      async login({ email, password }) {
        // Demo only: any non-empty password is accepted for seeded users.
        const outcome = await run(() =>
          store.transact((db) => {
            const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
            if (!u || u.status !== "active" || !password) {
              recordAudit(
                db,
                null,
                {
                  action: "auth.login_failed",
                  entityType: "user",
                  entityId: u?.id ?? "-",
                  summary: `Failed login for ${email}`,
                },
                now(),
              );
              return { ok: false as const };
            }
            u.lastLoginAt = stamp();
            db.session = { userId: u.id };
            audit(db, {
              action: "auth.login",
              entityType: "user",
              entityId: u.id,
              summary: `${u.role} logged in`,
            });
            return { ok: true as const, user: u };
          }),
        );
        if (!outcome.ok) throw new ApiError("unauthorized", "Invalid email or password");
        return outcome.user;
      },

      register: (input) =>
        run(() =>
          store.transact((db) => {
            const data = parse(RegisterSchema, input);
            const email = data.email.toLowerCase();
            if (db.users.some((u) => u.email.toLowerCase() === email))
              throw new ApiError("conflict", "An account with this email already exists");
            const ts = stamp();
            const patientId = newId("pat");
            const userId = newId("usr");
            const patient: Patient = {
              id: patientId,
              userId,
              identifier: [
                { system: SYSTEMS.mrn, value: `MRN-${1000 + db.patients.length + 1}`, type: "MR" },
              ],
              name: { given: [data.givenName], family: data.familyName },
              gender: "unknown",
              telecom: [{ system: "email", value: email, use: "home" }],
              status: "active",
              demographicsComplete: false,
              createdAt: ts,
              updatedAt: ts,
            };
            const user: User = {
              id: userId,
              email,
              displayName: `${data.givenName} ${data.familyName}`,
              role: "patient",
              status: "active",
              patientId,
              lastLoginAt: ts,
              createdAt: ts,
              updatedAt: ts,
            };
            db.patients.push(patient);
            db.users.push(user);
            db.session = { userId };
            audit(db, {
              action: "auth.registered",
              entityType: "user",
              entityId: userId,
              summary: "Patient account created",
            });
            audit(db, {
              action: "patient.created",
              entityType: "patient",
              entityId: patientId,
              summary: "Patient record created (self-registration)",
            });
            return user;
          }),
        ),

      logout: () =>
        run(() =>
          store.transact((db) => {
            const a = actorFromSession(db);
            if (a)
              audit(db, {
                action: "auth.logout",
                entityType: "user",
                entityId: a.id!,
                summary: `${a.role} logged out`,
              });
            db.session = null;
          }),
        ),

      me: () =>
        run(() =>
          store.query((db) =>
            db.session ? (db.users.find((u) => u.id === db.session!.userId) ?? null) : null,
          ),
        ),
    },

    // -------------------------------------------------------------- patients
    patients: {
      list: (q = {}) =>
        run(() =>
          store.query((db) => {
            const a = actorFromSession(db);
            if (!a) throw new ApiError("unauthorized", "You must be logged in");
            if (!a.role || !can(a.role, "patient.search"))
              throw new ApiError("forbidden", "You do not have permission to search patients");
            const needle = q.search?.trim();
            const items = db.patients
              .filter((p) => !q.status || p.status === q.status)
              .filter((p) => !q.birthDate || p.birthDate === q.birthDate)
              .filter((p) => !needle || matchesPatientSearch(p, needle))
              .sort(
                (a, b) =>
                  a.name.family.localeCompare(b.name.family) ||
                  a.name.given[0].localeCompare(b.name.given[0]),
              );
            return paginate(items, q.page, q.pageSize);
          }),
        ),

      get: (id) =>
        run(() =>
          store.transact((db) => {
            const a = requireActor(db);
            const isOwn = a.role === "patient" && ownPatientId(db) === id;
            if (!isOwn && !(a.role && can(a.role, "patient.view_any")))
              throw new ApiError("forbidden", "You can only view your own record");
            const p = must(db.patients, id, "Patient");
            // Patients opening their own record is not an access event worth auditing.
            if (!isOwn)
              audit(db, {
                action: "patient.viewed",
                entityType: "patient",
                entityId: id,
                summary: "Patient record viewed",
              });
            return p;
          }),
        ),

      create: (input) =>
        run(() =>
          store.transact((db) => {
            requirePermission(
              db,
              "patient.register",
              "Only front-desk staff can register patients",
            );
            const data = parse(PatientCreateSchema, input);
            const ts = stamp();
            const p: Patient = {
              ...data,
              id: newId("pat"),
              identifier: [
                { system: SYSTEMS.mrn, value: `MRN-${1000 + db.patients.length + 1}`, type: "MR" },
              ],
              createdAt: ts,
              updatedAt: ts,
            };
            db.patients.push(p);
            audit(db, {
              action: "patient.created",
              entityType: "patient",
              entityId: p.id,
              summary: "Patient registered",
            });
            return p;
          }),
        ),

      update: (id, patch) =>
        run(() =>
          store.transact((db) => {
            const a = requireActor(db);
            const isOwn = a.role === "patient" && ownPatientId(db) === id;
            const isStaff = !!a.role && can(a.role, "patient.edit_demographics");
            if (!isOwn && !isStaff)
              throw new ApiError("forbidden", "You can only edit your own profile");
            if (isOwn && patch.status !== undefined)
              throw new ApiError("forbidden", "Only staff can change a patient's status");
            const p = must(db.patients, id, "Patient");
            const before = structuredClone(p);
            const data = onlyProvided(parse(PatientUpdateSchema, patch), patch);
            Object.assign(p, data, { updatedAt: stamp() });
            // Optional fields are cleared by sending the key with `undefined`.
            for (const key of CLEARABLE_PATIENT_FIELDS)
              if (key in patch && patch[key] === undefined) delete p[key];
            // The signed-in account's display name follows the patient's name.
            const owner = p.userId ? db.users.find((u) => u.id === p.userId) : undefined;
            if (owner && data.name) {
              owner.displayName = fullName(p);
              owner.updatedAt = stamp();
            }
            const diff = changedFields(before, p);
            audit(db, {
              action: "patient.updated",
              entityType: "patient",
              entityId: id,
              summary: "Patient demographics updated",
              ...(diff ?? {}),
            });
            return p;
          }),
        ),

      setStatus: (id, status) =>
        run(() =>
          store.transact((db) => {
            requirePermission(db, "patient.change_status", "Only staff can change patient status");
            const p = must(db.patients, id, "Patient");
            const prev = p.status;
            if (prev === status) return p;
            p.status = status;
            p.updatedAt = stamp();
            audit(db, {
              action: "patient.status_changed",
              entityType: "patient",
              entityId: id,
              summary: `Patient status ${prev} -> ${status}`,
              before: { status: prev },
              after: { status },
            });
            // Inactive/archived patients cannot sign in; reactivating restores sign-in.
            const owner = p.userId ? db.users.find((u) => u.id === p.userId) : undefined;
            const accountStatus = status === "active" ? "active" : "inactive";
            if (owner && owner.status !== accountStatus) {
              const prevAccount = owner.status;
              owner.status = accountStatus;
              owner.updatedAt = stamp();
              audit(db, {
                action: "user.status_changed",
                entityType: "user",
                entityId: owner.id,
                summary: `Account ${prevAccount} -> ${accountStatus} (patient status change)`,
                before: { status: prevAccount },
                after: { status: accountStatus },
              });
            }
            return p;
          }),
        ),
    },

    // -------------------------------------------------------------- appointments
    appointments: {
      list: (f = {}) =>
        run(() =>
          store.query((db) => {
            const actor = requireActor(db);
            if (
              !can(actor.role, "appointment.view_own") &&
              !can(actor.role, "appointment.view_all") &&
              !can(actor.role, "appointment.view_provider_schedule")
            )
              throw new ApiError("forbidden", "You do not have permission to do that");
            const statuses = f.status ? (Array.isArray(f.status) ? f.status : [f.status]) : null;
            // Patients only ever see their own appointments, whatever filter they send.
            const patientId = actor.role === "patient" ? ownPatientId(db as Db) : f.patientId;
            if (actor.role === "patient" && !patientId) return [];
            return db.appointments
              .filter((a) => !patientId || a.patientId === patientId)
              .filter((a) => !f.providerId || a.providerId === f.providerId)
              .filter((a) => !f.facilityId || a.facilityId === f.facilityId)
              .filter((a) => !statuses || statuses.includes(a.status))
              .filter((a) => !f.from || a.start >= f.from)
              .filter((a) => !f.to || a.start <= f.to)
              .sort((a, b) => a.start.localeCompare(b.start));
          }),
        ),

      get: (id) =>
        run(() =>
          store.query((db) => {
            const actor = requireActor(db);
            const appt = must(db.appointments, id, "Appointment");
            if (actor.role === "patient" && appt.patientId !== ownPatientId(db as Db))
              throw new ApiError("forbidden", "That is not your appointment");
            return appt;
          }),
        ),

      getSlots: (providerId, date) =>
        run(() =>
          store.query((db) => {
            requireActor(db);
            const prov = must(db.providers, providerId, "Provider");
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
              throw new ApiError("validation", "date must be YYYY-MM-DD");
            return generateSlots(prov, date).map((w) => ({
              ...w,
              available:
                Date.parse(w.start) > now().getTime() &&
                !hasConflict(db as Db, providerId, w.start, w.end),
            }));
          }),
        ),

      create: (input) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            const data = parse(AppointmentCreateSchema, input);
            const patient = must(db.patients, data.patientId, "Patient");
            const isOwn =
              can(actor.role, "appointment.book_own") && data.patientId === ownPatientId(db);
            if (!isOwn && !can(actor.role, "appointment.schedule_for_patient"))
              throw new ApiError("forbidden", "You can only book appointments for yourself");
            if (patient.status !== "active")
              throw new ApiError("conflict", "This patient record is not active");
            const prov = must(db.providers, data.providerId, "Provider");
            const fac = must(db.facilities, data.facilityId, "Facility");
            if (prov.facilityId !== fac.id)
              throw new ApiError("validation", "That provider does not work at this facility");
            assertBookableWindow(db, data.providerId, data.start, data.end);
            if (hasConflict(db, data.providerId, data.start, data.end))
              throw new ApiError("conflict", "That time slot is no longer available");
            const ts = stamp();
            const appt: Appointment = {
              ...data,
              status: "booked",
              id: newId("apt"),
              createdBy: actor.id!,
              createdAt: ts,
              updatedAt: ts,
            };
            db.appointments.push(appt);
            audit(db, {
              action: "appointment.created",
              entityType: "appointment",
              entityId: appt.id,
              summary: `Appointment booked for ${fullName(patient)}`,
              after: { start: appt.start, providerId: appt.providerId, status: appt.status },
            });
            notifyAppointment(
              db,
              appt,
              "appointment_booked",
              "Appointment booked",
              describeAppointment(db, appt),
            );
            return appt;
          }),
        ),

      reschedule: (id, { start, end }) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            const appt = must(db.appointments, id, "Appointment");
            assertCanTouch(db, appt, actor, "reschedule");
            if (!SLOT_BLOCKING_STATUSES.includes(appt.status))
              throw new ApiError("conflict", `A ${appt.status} appointment cannot be rescheduled`);
            assertBookableWindow(db, appt.providerId, start, end);
            if (hasConflict(db, appt.providerId, start, end, id))
              throw new ApiError("conflict", "That time slot is no longer available");
            const before = { start: appt.start, end: appt.end, status: appt.status };
            appt.start = start;
            appt.end = end;
            if (appt.status === "requested" || appt.status === "checked_in") appt.status = "booked";
            appt.updatedAt = stamp();
            audit(db, {
              action: "appointment.rescheduled",
              entityType: "appointment",
              entityId: id,
              summary: "Appointment rescheduled",
              before,
              after: { start, end, status: appt.status },
            });
            notifyAppointment(
              db,
              appt,
              "appointment_rescheduled",
              "Appointment rescheduled",
              `${describeAppointment(db, appt)} (was ${format(new Date(before.start), "EEE MMM d 'at' h:mm a")}).`,
            );
            return appt;
          }),
        ),

      setStatus: (id, status, reason) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            const appt = must(db.appointments, id, "Appointment");
            assertCanTouch(db, appt, actor, "change");
            // Who may make which change (patients can only cancel their own visit).
            const allowed =
              status === "cancelled"
                ? true
                : status === "checked_in"
                  ? can(actor.role, "appointment.check_in")
                  : status === "completed"
                    ? actor.role === "provider"
                    : can(actor.role, "appointment.update_status");
            if (!allowed)
              throw new ApiError("forbidden", `You cannot mark this appointment as ${status}`);
            if (!APPOINTMENT_TRANSITIONS[appt.status].includes(status))
              throw new ApiError(
                "conflict",
                `Cannot change appointment from ${appt.status} to ${status}`,
              );
            const prev = appt.status;
            appt.status = status;
            if (status === "cancelled" && reason?.trim()) appt.cancelReason = reason.trim();
            appt.updatedAt = stamp();
            audit(db, {
              action:
                status === "cancelled" ? "appointment.cancelled" : "appointment.status_changed",
              entityType: "appointment",
              entityId: id,
              summary: `Appointment ${prev} -> ${status}`,
              before: { status: prev },
              after: { status, ...(reason?.trim() ? { reason: reason.trim() } : {}) },
            });
            if (status === "cancelled") {
              notifyAppointment(
                db,
                appt,
                "appointment_cancelled",
                "Appointment cancelled",
                `${describeAppointment(db, appt)}${reason?.trim() ? `. Reason: ${reason.trim()}` : ""}`,
              );
            } else {
              const label =
                { checked_in: "checked in", completed: "completed", no_show: "marked as no-show" }[
                  status as "checked_in" | "completed" | "no_show"
                ] ?? status;
              notifyAppointment(
                db,
                appt,
                "appointment_status_changed",
                `Appointment ${label}`,
                describeAppointment(db, appt),
              );
            }
            return appt;
          }),
        ),
    },

    // -------------------------------------------------------------- documents
    documents: {
      list: (patientId) =>
        run(() =>
          store.transact((db) => {
            assertDocumentAccess(db, patientId, "read");
            return db.documents
              .filter((d) => d.patientId === patientId && !d.deletedAt)
              .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
          }),
        ),

      get: (id) =>
        run(() =>
          store.transact((db) => {
            const d = must(db.documents, id, "Document");
            if (d.deletedAt) throw new ApiError("not_found", "Document not found");
            assertDocumentAccess(db, d.patientId, "read");
            audit(db, {
              action: "document.viewed",
              entityType: "patient_document",
              entityId: id,
              summary: `Document viewed (${d.type})`,
            });
            return d;
          }),
        ),

      async upload(input) {
        const data = parse(DocumentUploadSchema, input);
        const doc = await run(() =>
          store.transact((db) => {
            const actor = assertDocumentAccess(db, data.patientId, "write");
            must(db.patients, data.patientId, "Patient");
            const { dataUrl, ...meta } = data;
            void dataUrl;
            const id = newId("doc");
            const d = {
              ...meta,
              id,
              storageKey: `blob_${id}`,
              status: "uploaded" as const,
              uploadedBy: actor.id!,
              uploadedAt: stamp(),
            };
            db.documents.push(d);
            audit(db, {
              action: "document.uploaded",
              entityType: "patient_document",
              entityId: id,
              summary: `Document uploaded (${d.type}, ${d.fileName})`,
            });
            return d;
          }),
        );
        await store.setBlob(doc.storageKey, data.dataUrl);
        return doc;
      },

      view: (id) => readDocumentFile(id, "viewed"),
      download: (id) => readDocumentFile(id, "downloaded"),

      async remove(id) {
        const doc = await run(() =>
          store.transact((db) => {
            const d = must(db.documents, id, "Document");
            if (d.deletedAt) throw new ApiError("not_found", "Document not found");
            assertDocumentAccess(db, d.patientId, "write");
            d.deletedAt = stamp(); // soft delete: the record and its audit trail stay
            audit(db, {
              action: "document.deleted",
              entityType: "patient_document",
              entityId: id,
              summary: `Document deleted (${d.fileName})`,
            });
            return d;
          }),
        );
        await store.deleteBlob(doc.storageKey); // the file contents are really gone
      },
    },

    // -------------------------------------------------------------- intake
    intake: {
      get: (query) =>
        run(() =>
          store.transact((db) => {
            const actor = assertIntakeAccess(db, query.patientId);
            const form = findIntake(db, query.patientId, query.appointmentId);
            // Providers only ever see forms the patient has finished and locked.
            if (!form || (actor.role !== "patient" && form.status !== "submitted")) return null;
            if (actor.role !== "patient") auditIntakeViewed(db, query.patientId, 1);
            return form;
          }),
        ),

      list: (patientId) =>
        run(() =>
          store.transact((db) => {
            const actor = assertIntakeAccess(db, patientId);
            const mine = actor.role === "patient";
            const forms = db.intakes
              .filter((f) => f.patientId === patientId && (mine || f.status === "submitted"))
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
            if (!mine) auditIntakeViewed(db, patientId, forms.length);
            return forms;
          }),
        ),

      saveDraft: (input) =>
        run(() =>
          store.transact((db) => {
            const data = parse(IntakeSaveSchema, input);
            return saveIntake(db, data, false);
          }),
        ),

      submit: (input) =>
        run(() =>
          store.transact((db) => {
            const data = parse(IntakeSaveSchema, input);
            return saveIntake(db, data, true);
          }),
        ),
    },

    // -------------------------------------------------------------- encounters
    encounters: {
      list: (f = {}) =>
        run(() =>
          store.query((db) => {
            requirePermission(db as Db, "encounter.view");
            return db.encounters
              .filter((e) => !f.patientId || e.patientId === f.patientId)
              .filter((e) => !f.providerId || e.providerId === f.providerId)
              .filter((e) => !f.status || e.status === f.status)
              .sort((a, b) => b.start.localeCompare(a.start));
          }),
        ),
      get: (id) =>
        run(() =>
          store.query((db) => {
            requirePermission(db as Db, "encounter.view");
            return must(db.encounters, id, "Encounter");
          }),
        ),
      ensure: (input) =>
        run(() =>
          store.transact((db) => {
            const actor = requirePermission(db, "encounter.create");
            const providerId = providerIdOf(db, actor);
            if (!providerId) throw new ApiError("forbidden", "Only a provider can start a note");
            const patient = must(db.patients, input.patientId, "Patient");
            const provider = must(db.providers, providerId, "Provider");
            const appt = input.appointmentId
              ? must(db.appointments, input.appointmentId, "Appointment")
              : undefined;
            if (appt && appt.patientId !== patient.id)
              throw new ApiError("validation", "That appointment belongs to another patient");
            if (appt && appt.providerId !== providerId)
              throw new ApiError("forbidden", "That appointment is on another provider's schedule");
            const existing = db.encounters.find((e) =>
              appt
                ? e.appointmentId === appt.id
                : !e.appointmentId &&
                  e.patientId === patient.id &&
                  e.providerId === providerId &&
                  e.status === "in_progress" &&
                  // once its note is signed, the next ad-hoc note is a new encounter
                  !db.notes.some((n) => n.encounterId === e.id && n.status === "approved"),
            );
            if (existing) return existing;
            const ts = stamp();
            const e = {
              id: newId("enc"),
              patientId: patient.id,
              providerId,
              ...(appt ? { appointmentId: appt.id } : {}),
              facilityId: appt?.facilityId ?? provider.facilityId,
              status: "in_progress" as const,
              class: "AMB",
              reason: appt?.reason || "Chart review",
              start: appt?.start ?? ts,
              createdAt: ts,
              updatedAt: ts,
            };
            db.encounters.push(e);
            audit(db, {
              action: "encounter.created",
              entityType: "encounter",
              entityId: e.id,
              summary: "Encounter started for a clinical note",
            });
            return e;
          }),
        ),
      create: (input) =>
        run(() =>
          store.transact((db) => {
            requirePermission(db, "encounter.create");
            const data = parse(EncounterCreateSchema, input);
            must(db.patients, data.patientId, "Patient");
            must(db.providers, data.providerId, "Provider");
            const ts = stamp();
            const e = { ...data, id: newId("enc"), createdAt: ts, updatedAt: ts };
            db.encounters.push(e);
            audit(db, {
              action: "encounter.created",
              entityType: "encounter",
              entityId: e.id,
              summary: "Encounter started",
            });
            return e;
          }),
        ),
      finish: (id) =>
        run(() =>
          store.transact((db) => {
            requirePermission(db, "encounter.create");
            const e = must(db.encounters, id, "Encounter");
            if (e.status === "finished")
              throw new ApiError("conflict", "Encounter is already finished");
            e.status = "finished";
            e.end = stamp();
            e.updatedAt = e.end;
            const appt = e.appointmentId
              ? db.appointments.find((a) => a.id === e.appointmentId)
              : undefined;
            if (appt && APPOINTMENT_TRANSITIONS[appt.status].includes("completed")) {
              appt.status = "completed";
              appt.updatedAt = e.end;
            }
            audit(db, {
              action: "encounter.finished",
              entityType: "encounter",
              entityId: id,
              summary: "Encounter finished",
            });
            return e;
          }),
        ),
    },

    // -------------------------------------------------------------- clinical notes
    notes: {
      listByEncounter: (encounterId) =>
        run(() =>
          store.query((db) => {
            requirePermission(db as Db, "clinical.view");
            return db.notes
              .filter((n) => n.encounterId === encounterId)
              .sort((a, b) => a.version - b.version);
          }),
        ),
      listByPatient: (patientId) =>
        run(() =>
          store.query((db) => {
            requirePermission(db as Db, "clinical.view");
            return db.notes
              .filter((n) => n.patientId === patientId)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          }),
        ),
      get: (id) =>
        run(() =>
          store.transact((db) => {
            requirePermission(db, "clinical.view");
            const n = must(db.notes, id, "Note");
            audit(db, {
              action: "note.viewed",
              entityType: "clinical_note",
              entityId: id,
              summary: `Clinical note viewed (${n.status})`,
            });
            return n;
          }),
        ),
      create: (input) =>
        run(() =>
          store.transact((db) => {
            const actor = requirePermission(db, "note.edit");
            const data = parse(ClinicalNoteCreateSchema, input);
            if (data.status === "approved")
              throw new ApiError(
                "validation",
                "A note cannot be created as approved; a provider must approve it",
              );
            const enc = must(db.encounters, data.encounterId, "Encounter");
            must(db.patients, data.patientId, "Patient");
            if (enc.patientId !== data.patientId)
              throw new ApiError("validation", "That encounter belongs to another patient");
            const ts = stamp();
            const note = {
              ...data,
              id: newId("note"),
              authorId: actor.id!,
              version: 1,
              ...(data.aiGenerated
                ? {
                    aiOriginal: {
                      subjective: data.subjective,
                      objective: data.objective,
                      assessment: data.assessment,
                      plan: data.plan,
                    },
                  }
                : {}),
              createdAt: ts,
              updatedAt: ts,
            };
            db.notes.push(note);
            audit(db, {
              action: data.aiGenerated ? "ai.draft.saved" : "note.created",
              entityType: "clinical_note",
              entityId: note.id,
              summary: `Clinical note created (${note.status})`,
            });
            return note;
          }),
        ),
      update: (id, patch) =>
        run(() =>
          store.transact((db) => {
            requirePermission(db, "note.edit");
            const n = must(db.notes, id, "Note");
            if (n.status === "approved")
              throw new ApiError(
                "conflict",
                "Approved notes are read-only. Create an amendment instead.",
              );
            const before = structuredClone(n);
            const next = { ...onlyProvided(patch, patch) };
            if (next.missingResolved)
              next.missingResolved = next.missingResolved.filter((x) =>
                (next.missingInformation ?? n.missingInformation).includes(x),
              );
            Object.assign(n, next);
            const diff = changedFields(before, n);
            if (!diff) return n;
            n.updatedAt = stamp();
            // Ticking a checklist item alone is not an edit of the note text.
            if (SOAP_FIELDS.some((k) => n[k] !== before[k])) n.status = "provider_edited";
            audit(db, {
              action: "note.edited",
              entityType: "clinical_note",
              entityId: id,
              summary: "Clinical note edited",
              ...diff,
            });
            return n;
          }),
        ),
      markEdited: (id) =>
        run(() =>
          store.transact((db) => {
            requirePermission(db, "note.edit");
            const n = must(db.notes, id, "Note");
            if (n.status !== "ai_draft")
              throw new ApiError("conflict", "Only an AI draft needs to be marked as reviewed");
            n.status = "provider_edited";
            n.updatedAt = stamp();
            audit(db, {
              action: "note.edited",
              entityType: "clinical_note",
              entityId: id,
              summary: "AI draft reviewed by provider (marked as edited)",
              before: { status: "ai_draft" },
              after: { status: "provider_edited" },
            });
            return n;
          }),
        ),
      approve: (id) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            if (actor.role !== "provider")
              throw new ApiError("forbidden", "Only a provider can approve a clinical note");
            requirePermission(db, "note.approve");
            const n = must(db.notes, id, "Note");
            if (n.status === "approved") throw new ApiError("conflict", "Note is already approved");
            if (n.aiGenerated && n.status === "ai_draft")
              throw new ApiError(
                "conflict",
                "Review the AI draft first: edit it, or mark it as reviewed, before approving",
              );
            const prev = n.status;
            n.status = "approved";
            n.approvedBy = actor.id!;
            n.approvedAt = stamp();
            n.updatedAt = n.approvedAt;
            audit(db, {
              action: "note.approved",
              entityType: "clinical_note",
              entityId: id,
              summary: `Clinical note v${n.version} approved and signed`,
              before: { status: prev },
              after: { status: "approved" },
            });
            return n;
          }),
        ),
      amend: (id) =>
        run(() =>
          store.transact((db) => {
            const actor = requirePermission(db, "note.edit");
            const n = must(db.notes, id, "Note");
            if (n.status !== "approved")
              throw new ApiError("conflict", "Only an approved note can be amended");
            if (db.notes.some((x) => x.encounterId === n.encounterId && x.version > n.version))
              throw new ApiError(
                "conflict",
                "A newer version already exists. Open that one instead.",
              );
            const ts = stamp();
            const next = {
              ...structuredClone(n),
              id: newId("note"),
              version: n.version + 1,
              status: "provider_edited" as const,
              supersedes: n.id,
              authorId: actor.id!,
              createdAt: ts,
              updatedAt: ts,
            };
            delete next.approvedBy;
            delete next.approvedAt;
            db.notes.push(next);
            audit(db, {
              action: "note.amended",
              entityType: "clinical_note",
              entityId: next.id,
              summary: `Amendment started: version ${next.version} of an approved note`,
            });
            return next;
          }),
        ),
    },

    // -------------------------------------------------------------- clinical lists
    clinical: {
      diagnoses: clinicalList("diagnoses", "diagnosis", "dx", DiagnosisCreateSchema),
      medications: clinicalList("medications", "medication", "med", MedicationCreateSchema),
      allergies: clinicalList("allergies", "allergy", "alg", AllergyCreateSchema),
      vitals: {
        list: (patientId) =>
          run(() =>
            store.query((db) =>
              db.vitals
                .filter((v) => v.patientId === patientId)
                .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)),
            ),
          ),
        create: (input) =>
          run(() =>
            store.transact((db) => {
              const actor = requireActor(db);
              const data = parse(VitalCreateSchema, input);
              must(db.patients, data.patientId, "Patient");
              const v = { ...data, id: newId("vit"), recordedBy: actor.id! };
              db.vitals.push(v);
              audit(db, {
                action: "vital.created",
                entityType: "vital",
                entityId: v.id,
                summary: `Vital recorded (${v.coding.display})`,
              });
              return v;
            }),
          ),
      },
    },

    // -------------------------------------------------------------- insurance + eligibility
    insurance: {
      list: (patientId) =>
        run(() =>
          store.query((db) =>
            db.insurancePolicies
              .filter((p) => p.patientId === patientId)
              .sort((a, b) => a.priority.localeCompare(b.priority)),
          ),
        ),
      get: (id) => run(() => store.query((db) => must(db.insurancePolicies, id, "Policy"))),
      create: (input) =>
        run(() =>
          store.transact((db) => {
            requireActor(db);
            const data = parse(InsurancePolicyCreateSchema, input);
            must(db.patients, data.patientId, "Patient");
            const ts = stamp();
            const p = {
              ...data,
              id: newId("pol"),
              coverageStatus: "unknown" as const,
              createdAt: ts,
              updatedAt: ts,
            };
            db.insurancePolicies.push(p);
            audit(db, {
              action: "insurance.created",
              entityType: "insurance_policy",
              entityId: p.id,
              summary: `Insurance policy added (${p.payerName})`,
            });
            return p;
          }),
        ),
      update: (id, patch) =>
        run(() =>
          store.transact((db) => {
            requireActor(db);
            const p = must(db.insurancePolicies, id, "Policy");
            const before = structuredClone(p);
            Object.assign(
              p,
              onlyProvided(parse(InsurancePolicyCreateSchema.partial(), patch), patch),
              { updatedAt: stamp() },
            );
            const diff = changedFields(before, p);
            audit(db, {
              action: "insurance.updated",
              entityType: "insurance_policy",
              entityId: id,
              summary: "Insurance policy updated",
              ...(diff ?? {}),
            });
            return p;
          }),
        ),
    },

    eligibility: {
      check: (policyId) =>
        run(
          () =>
            store.transact((db) => {
              const actor = requireActor(db);
              const policy = must(db.insurancePolicies, policyId, "Policy");
              const response = simulateEligibility(policy.memberId);
              const requestedAt = stamp();
              const check: EligibilityCheck = {
                id: newId("elg"),
                policyId,
                patientId: policy.patientId,
                requestedBy: actor.id!,
                requestedAt,
                serviceDate: requestedAt.slice(0, 10),
                status: response.status,
                response,
                latencyMs: eligibilityDelay + latency,
                simulated: true,
              };
              db.eligibilityChecks.push(check);
              policy.coverageStatus = response.status;
              policy.updatedAt = requestedAt;
              audit(db, {
                action: "eligibility.checked",
                entityType: "eligibility_check",
                entityId: check.id,
                summary: `Eligibility check (simulated): ${response.status}`,
              });
              return check;
            }),
          eligibilityDelay,
        ),
      history: (f = {}) =>
        run(() =>
          store.query((db) =>
            db.eligibilityChecks
              .filter((c) => !f.policyId || c.policyId === f.policyId)
              .filter((c) => !f.patientId || c.patientId === f.patientId)
              .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)),
          ),
        ),
    },

    // -------------------------------------------------------------- audit
    audit: {
      list: (q = {}) =>
        run(() =>
          store.query((db) => {
            const items = db.auditLogs
              .filter((l) => !q.userId || l.userId === q.userId)
              .filter((l) => !q.role || l.role === q.role)
              .filter(
                (l) => !q.action || l.action === q.action || l.action.startsWith(`${q.action}.`),
              )
              .filter((l) => !q.entityType || l.entityType === q.entityType)
              .filter((l) => !q.entityId || l.entityId === q.entityId)
              .filter((l) => !q.from || l.timestamp >= q.from)
              .filter((l) => !q.to || l.timestamp <= q.to)
              .filter(
                (l) =>
                  !q.search ||
                  contains(`${l.userName} ${l.action} ${l.summary} ${l.entityId}`, q.search),
              )
              .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
            return paginate(items, q.page, q.pageSize);
          }),
        ),
    },

    // -------------------------------------------------------------- notifications
    notifications: {
      list: () =>
        run(() =>
          store.query((db) =>
            db.session
              ? db.notifications
                  .filter((n) => n.userId === db.session!.userId)
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              : [],
          ),
        ),
      markRead: (id) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            const n = must(db.notifications, id, "Notification");
            if (n.userId !== actor.id) throw new ApiError("forbidden", "Not your notification");
            n.read = true;
            audit(db, {
              action: "notification.read",
              entityType: "notification",
              entityId: id,
              summary: "Notification marked read",
            });
            return n;
          }),
        ),
      markAllRead: () =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            const mine = db.notifications.filter((n) => n.userId === actor.id && !n.read);
            mine.forEach((n) => (n.read = true));
            if (mine.length)
              audit(db, {
                action: "notification.read_all",
                entityType: "notification",
                entityId: "-",
                summary: `${mine.length} notifications marked read`,
              });
          }),
        ),
    },

    // -------------------------------------------------------------- users
    users: {
      list: (q = {}) =>
        run(() =>
          store.query((db) =>
            db.users
              .filter((u) => !q.role || u.role === q.role)
              .filter((u) => !q.status || u.status === q.status)
              .filter((u) => !q.search || contains(`${u.displayName} ${u.email}`, q.search))
              .sort((a, b) => a.displayName.localeCompare(b.displayName)),
          ),
        ),
      create: (input) =>
        run(() =>
          store.transact((db) => {
            requireActor(db);
            const data = parse(UserCreateSchema, input);
            if (db.users.some((u) => u.email.toLowerCase() === data.email.toLowerCase()))
              throw new ApiError("conflict", "Email already in use");
            const ts = stamp();
            const u: User = { ...data, id: newId("usr"), createdAt: ts, updatedAt: ts };
            db.users.push(u);
            audit(db, {
              action: "user.created",
              entityType: "user",
              entityId: u.id,
              summary: `User created (${u.role})`,
            });
            return u;
          }),
        ),
      update: (id, patch) =>
        run(() =>
          store.transact((db) => {
            requireActor(db);
            const u = must(db.users, id, "User");
            const before = structuredClone(u);
            Object.assign(u, onlyProvided(patch, patch), { updatedAt: stamp() });
            const diff = changedFields(before, u);
            audit(db, {
              action: "user.updated",
              entityType: "user",
              entityId: id,
              summary: "User updated",
              ...(diff ?? {}),
            });
            return u;
          }),
        ),
      setStatus: (id, status) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            if (actor.id === id && status === "inactive")
              throw new ApiError("conflict", "You cannot deactivate your own account");
            const u = must(db.users, id, "User");
            const prev = u.status;
            u.status = status;
            u.updatedAt = stamp();
            audit(db, {
              action: "user.status_changed",
              entityType: "user",
              entityId: id,
              summary: `User ${prev} -> ${status}`,
              before: { status: prev },
              after: { status },
            });
            return u;
          }),
        ),
    },

    // -------------------------------------------------------------- providers & facilities
    providers: {
      list: () => run(() => store.query((db) => db.providers)),
      get: (id) => run(() => store.query((db) => must(db.providers, id, "Provider"))),
      update: (id, patch) =>
        run(() =>
          store.transact((db) => {
            const actor = requireActor(db);
            const p = must(db.providers, id, "Provider");
            const isAdmin = can(actor.role, "provider.configure");
            const ownProvider = db.users.find((u) => u.id === actor.id)?.providerId;
            const isOwnHours =
              can(actor.role, "availability.manage_own") &&
              ownProvider === id &&
              Object.keys(patch).every(
                (k) => k === "weeklyAvailability" || k === "appointmentDurationMin",
              );
            if (!isAdmin && !isOwnHours)
              throw new ApiError("forbidden", "You cannot change this provider");
            const data = parse(ProviderUpdateSchema, patch);
            if (data.weeklyAvailability) {
              const problem = validateWeeklyAvailability(data.weeklyAvailability);
              if (problem) throw new ApiError("validation", problem);
            }
            const before = structuredClone(p);
            Object.assign(p, onlyProvided(data, patch), {
              updatedAt: stamp(),
            });
            const diff = changedFields(before, p);
            audit(db, {
              action: isAdmin ? "provider.updated" : "provider.availability_updated",
              entityType: "provider",
              entityId: id,
              summary: isAdmin ? "Provider configuration updated" : "Working hours updated",
              ...(diff ?? {}),
            });
            return p;
          }),
        ),
    },
    facilities: {
      list: () => run(() => store.query((db) => db.facilities)),
      create: (input) =>
        run(() =>
          store.transact((db) => {
            requireActor(db);
            const data = parse(FacilityCreateSchema, input);
            const ts = stamp();
            const f = { ...data, id: newId("fac"), createdAt: ts, updatedAt: ts };
            db.facilities.push(f);
            audit(db, {
              action: "facility.created",
              entityType: "facility",
              entityId: f.id,
              summary: `Facility created (${f.name})`,
            });
            return f;
          }),
        ),
    },

    // -------------------------------------------------------------- ai (mock arrives in a later step)
    ai: {
      async processDocument(id) {
        // Step 1: mark the document as processing, so every screen can show it.
        const startedBy = await run(() =>
          store.transact((db) => {
            const d = must(db.documents, id, "Document");
            if (d.deletedAt) throw new ApiError("not_found", "Document not found");
            const actor = requireActor(db);
            if (actor.role === "patient") {
              requirePermission(db, "document.upload_own");
              if (d.patientId !== ownPatientId(db))
                throw new ApiError("forbidden", "You can only process your own documents");
            } else requirePermission(db, "ai.generate_draft");
            d.status = "processing";
            delete d.processingError;
            return actor.id;
          }),
        );
        // The "thinking" time.
        await wait(aiDelay);
        // Step 2: read the text and store the structured result (a DRAFT, never approved).
        const outcome = await run(() =>
          store.transact((db) => {
            const d = must(db.documents, id, "Document");
            if (d.deletedAt)
              throw new ApiError("not_found", "Document was deleted while processing");
            const actor = requireActor(db);
            // Someone else signed in during the "thinking" time: don't attribute the result to them.
            if (actor.id !== startedBy)
              throw new ApiError(
                "conflict",
                "The session changed while the document was processing",
              );
            if (!d.extractedText?.trim()) {
              const message =
                "The demo AI can only read text-based files and the sample documents. Try a TXT file or a sample.";
              d.status = "failed";
              d.processingError = message;
              audit(db, {
                action: "ai.extraction.failed",
                entityType: "patient_document",
                entityId: id,
                summary: `AI extraction failed (${d.fileName}): no readable text`,
              });
              return { failed: message };
            }
            const patient = must(db.patients, d.patientId, "Patient");
            const extraction = extractFromText(d.extractedText, {
              documentId: d.id,
              documentType: d.type,
              patient: {
                givenNames: patient.name.given,
                family: patient.name.family,
                birthDate: patient.birthDate,
              },
              now: stamp(),
            });
            db.extractions = db.extractions.filter((e) => e.documentId !== id);
            db.extractions.push(extraction);
            d.status = "processed";
            d.processedAt = extraction.generatedAt;
            delete d.processingError;
            const items =
              extraction.medications.length +
              extraction.allergies.length +
              extraction.diagnoses.length +
              extraction.vitals.length +
              extraction.labResults.length;
            audit(db, {
              action: "ai.extraction.run",
              entityType: "patient_document",
              entityId: id,
              summary: `AI extraction run on ${d.fileName}: ${items} items (draft)`,
            });
            if (actor.role === "patient")
              notify(
                db,
                actor.id!,
                "document_processed",
                "Document processed",
                `${d.fileName} was read. A provider will review the results.`,
                "/portal/documents",
              );
            return { extraction };
          }),
        );
        if (!outcome.extraction)
          throw new ApiError("validation", outcome.failed ?? "The document could not be read");
        return outcome.extraction;
      },

      getExtraction: (documentId) =>
        run(() =>
          store.transact((db) => {
            const d = must(db.documents, documentId, "Document");
            if (d.deletedAt) throw new ApiError("not_found", "Document not found");
            const actor = assertExtractionAccess(db, d.patientId);
            const e = db.extractions.find((x) => x.documentId === documentId) ?? null;
            if (e && actor.role !== "patient")
              audit(db, {
                action: "ai.extraction.viewed",
                entityType: "patient_document",
                entityId: documentId,
                summary: `AI extraction viewed (${d.fileName})`,
              });
            return e;
          }),
        ),

      listExtractions: (patientId) =>
        run(() =>
          store.transact((db) => {
            const actor = assertExtractionAccess(db, patientId);
            if (actor.role === "patient")
              throw new ApiError("forbidden", "AI summaries are for providers");
            const live = new Set(
              db.documents
                .filter((d) => d.patientId === patientId && !d.deletedAt)
                .map((d) => d.id),
            );
            const list = db.extractions.filter((e) => live.has(e.documentId));
            audit(db, {
              action: "ai.summary.viewed",
              entityType: "patient",
              entityId: patientId,
              summary: `AI summary viewed (${list.length} document${list.length === 1 ? "" : "s"})`,
            });
            return list;
          }),
        ),

      generateNoteDraft: (input) =>
        run(() =>
          store.transact((db) => {
            const actor = requirePermission(db, "ai.generate_draft");
            const patient = must(db.patients, input.patientId, "Patient");
            const appt = input.appointmentId
              ? must(db.appointments, input.appointmentId, "Appointment")
              : undefined;
            if (appt && appt.patientId !== patient.id)
              throw new ApiError("validation", "That appointment belongs to another patient");
            if (appt && appt.providerId !== providerIdOf(db, actor))
              throw new ApiError("forbidden", "That appointment is on another provider's schedule");

            const forms = db.intakes
              .filter((f) => f.patientId === patient.id && f.status === "submitted")
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
            const intake =
              (appt && forms.find((f) => f.appointmentId === appt.id)) ||
              forms.find((f) => !f.appointmentId) ||
              forms[0] ||
              null;
            const docs = db.documents.filter((d) => d.patientId === patient.id && !d.deletedAt);
            const extractions = db.extractions.filter((e) =>
              docs.some((d) => d.id === e.documentId),
            );
            const fileNames = Object.fromEntries(docs.map((d) => [d.id, d.fileName]));
            const summary = buildPatientSummary({ extractions, intake, fileNames });
            const draft = buildNoteDraft({
              patient,
              appointmentId: appt?.id,
              appointmentReason: appt?.reason,
              summary,
              intake,
              documents: extractions.map((e) => ({
                documentId: e.documentId,
                kind: e.documentKind,
                summary: e.summary,
                source: [...e.labResults, ...e.medications, ...e.diagnoses, ...e.recommendations][0]
                  ?.source,
              })),
              now: stamp(),
            });
            for (const d of docs.filter((x) => x.status !== "processed"))
              draft.missingInformation.push(
                d.status === "failed"
                  ? `${d.fileName} could not be read by the AI. Review it manually`
                  : `${d.fileName} has not been processed yet`,
              );
            audit(db, {
              action: "ai.draft.generated",
              entityType: "patient",
              entityId: patient.id,
              summary: `AI note draft generated from ${extractions.length} document${extractions.length === 1 ? "" : "s"}${intake ? " and the intake form" : ""} (${draft.sources.length} sources)`,
            });
            return draft;
          }),
        ),
    },
  };

  return api;
}
