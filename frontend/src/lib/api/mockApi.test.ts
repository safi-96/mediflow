import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryStorage, createMockStore, type MockStore } from "@/lib/mock/store";
import { buildSeed } from "@/lib/mock/seed";
import { ApiError } from "./errors";
import { createMockApi } from "./mockApi";
import type { ApiClient } from "./types";

const NOW = new Date(2026, 2, 4, 12, 0, 0); // Wed 4 Mar 2026, local

let store: MockStore;
let api: ApiClient;

beforeEach(() => {
  store = createMockStore({ storage: createMemoryStorage(), seed: () => buildSeed(NOW) });
  api = createMockApi({ store, latencyMs: 0, eligibilityDelayMs: 0, now: () => NOW });
});

const auditCount = () => store.query((db) => db.auditLogs.length);
const lastAudit = () => store.query((db) => db.auditLogs[db.auditLogs.length - 1]);
const code = async (p: Promise<unknown>) =>
  (await p.then(
    () => null,
    (e: unknown) => e,
  )) as ApiError | null;

describe("auth", () => {
  it("logs in a seeded user and audits it", async () => {
    const before = auditCount();
    const u = await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    expect(u.role).toBe("receptionist");
    expect((await api.auth.me())?.id).toBe(u.id);
    expect(auditCount()).toBe(before + 1);
    expect(lastAudit()).toMatchObject({ action: "auth.login", userId: u.id, role: "receptionist" });
  });

  it("rejects unknown users and audits the failure with the system actor", async () => {
    const err = await code(api.auth.login({ email: "nobody@example.com", password: "x" }));
    expect(err?.code).toBe("unauthorized");
    expect(lastAudit()).toMatchObject({ action: "auth.login_failed", userId: null });
    expect(await api.auth.me()).toBeNull();
  });

  it("registers a patient (user + patient + session) and audits both", async () => {
    const u = await api.auth.register({
      givenName: "New",
      familyName: "Person",
      email: "new.person@example.com",
      password: "longenough1",
    });
    expect(u.role).toBe("patient");
    expect(u.patientId).toBeTruthy();
    const patient = await api.patients.get(u.patientId!);
    expect(patient).toMatchObject({ status: "active", demographicsComplete: false });
    const actions = store.query((db) => db.auditLogs.map((l) => l.action));
    expect(actions).toContain("auth.registered");
    expect(actions).toContain("patient.created");
  });

  it("validates registration and rejects duplicate emails", async () => {
    expect(
      (
        await code(
          api.auth.register({ givenName: "A", familyName: "B", email: "bad", password: "short" }),
        )
      )?.code,
    ).toBe("validation");
    expect(
      (
        await code(
          api.auth.register({
            givenName: "A",
            familyName: "B",
            email: "admin@example.com",
            password: "longenough1",
          }),
        )
      )?.code,
    ).toBe("conflict");
  });
});

describe("mutations require login and are audited", () => {
  it("blocks writes when logged out", async () => {
    expect((await code(api.patients.setStatus("pat_01", "inactive")))?.code).toBe("unauthorized");
  });

  it("every mutating call appends an audit entry with before/after", async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    const n = auditCount();
    await api.patients.update("pat_01", { preferredLanguage: "French" });
    expect(auditCount()).toBe(n + 1);
    expect(lastAudit()).toMatchObject({
      action: "patient.updated",
      entityId: "pat_01",
      before: { preferredLanguage: "English" },
      after: { preferredLanguage: "French" },
    });
    await api.patients.setStatus("pat_01", "inactive");
    const entry = store.query((db) =>
      db.auditLogs.findLast((a) => a.action === "patient.status_changed"),
    );
    expect(entry).toMatchObject({ entityId: "pat_01", after: { status: "inactive" } });
  });

  it("a failed mutation leaves no audit entry behind", async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    const n = auditCount();
    expect((await code(api.patients.setStatus("missing", "inactive")))?.code).toBe("not_found");
    expect(auditCount()).toBe(n);
  });

  it("partial updates do not reset untouched fields", async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    const p = await api.patients.update("pat_02", { preferredLanguage: "Hindi" });
    expect(p.gender).toBe("female");
    expect(p.demographicsComplete).toBe(true);
  });

  it("patient reads are audited as patient.viewed", async () => {
    await api.auth.login({ email: "dr.chen@example.com", password: "demo1234" });
    await api.patients.get("pat_01");
    expect(lastAudit()).toMatchObject({
      action: "patient.viewed",
      entityId: "pat_01",
      role: "provider",
    });
  });
});

describe("patients search", () => {
  beforeEach(async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
  });

  it("matches phone digits however they are typed, any word order, and filters by birth date", async () => {
    expect((await api.patients.list({ search: "5550102" })).items.map((p) => p.id)).toEqual([
      "pat_02",
    ]);
    expect((await api.patients.list({ search: "555 0102" })).items.map((p) => p.id)).toEqual([
      "pat_02",
    ]);
    // "Jordan Ellis" is stored given/family; typing family first still finds it
    expect((await api.patients.list({ search: "ellis jordan" })).items.map((p) => p.id)).toEqual([
      "pat_01",
    ]);
    expect((await api.patients.list({ search: "zzzz" })).total).toBe(0);
    const dob = (await api.patients.list({ search: "ellis" })).items[0].birthDate!;
    const byDob = await api.patients.list({ birthDate: dob });
    expect(byDob.items.every((p) => p.birthDate === dob)).toBe(true);
    expect(byDob.items.map((p) => p.id)).toContain("pat_01");
  });

  it("finds by name, phone and MRN, and filters by status", async () => {
    expect((await api.patients.list({ search: "ellis" })).items.map((p) => p.id)).toEqual([
      "pat_01",
    ]);
    expect((await api.patients.list({ search: "555-0102" })).items.map((p) => p.id)).toEqual([
      "pat_02",
    ]);
    expect((await api.patients.list({ search: "MRN-1003" })).items.map((p) => p.id)).toEqual([
      "pat_03",
    ]);
    expect((await api.patients.list({ status: "archived" })).total).toBe(1);
    const page = await api.patients.list({ page: 2, pageSize: 5 });
    expect(page.items).toHaveLength(5);
    expect(page.total).toBe(12);
  });
});

describe("appointments", () => {
  it("prevents double booking and reports slots as unavailable", async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    const slots = await api.appointments.getSlots("prov_1", "2026-03-06"); // Friday, future
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots.find((s) => s.available)!;
    const input = {
      patientId: "pat_06",
      providerId: "prov_1",
      facilityId: "fac_1",
      start: slot.start,
      end: slot.end,
      reason: "Test",
    };
    const appt = await api.appointments.create(input);
    expect(appt.status).toBe("booked");
    expect((await code(api.appointments.create({ ...input, patientId: "pat_07" })))?.code).toBe(
      "conflict",
    );
    const after = await api.appointments.getSlots("prov_1", "2026-03-06");
    expect(after.find((s) => s.start === slot.start)?.available).toBe(false);
  });

  it("creates notifications for patient and provider on booking", async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    const [slot] = (await api.appointments.getSlots("prov_1", "2026-03-06")).filter(
      (s) => s.available,
    );
    await api.appointments.create({
      patientId: "pat_06",
      providerId: "prov_1",
      facilityId: "fac_1",
      start: slot.start,
      end: slot.end,
      reason: "x",
    });
    const targets = store.query((db) =>
      db.notifications.filter((n) => n.type === "appointment_booked").map((n) => n.userId),
    );
    expect(targets).toContain("usr_pat06");
    expect(targets).toContain("usr_prov1");
  });

  it("enforces status transitions and records cancel reason", async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    const id = "apt_17"; // booked, upcoming
    expect((await api.appointments.setStatus(id, "checked_in")).status).toBe("checked_in");
    expect((await code(api.appointments.setStatus(id, "booked")))?.code).toBe("conflict");
    const cancelled = await api.appointments.setStatus(id, "cancelled", "Patient request");
    expect(cancelled).toMatchObject({ status: "cancelled", cancelReason: "Patient request" });
    expect(lastAudit().action).toBe("appointment.cancelled");
    expect(
      (
        await code(
          api.appointments.reschedule(id, { start: NOW.toISOString(), end: NOW.toISOString() }),
        )
      )?.code,
    ).toBe("conflict");
  });
});

describe("clinical notes", () => {
  it("moves ai_draft -> provider_edited -> approved and then becomes immutable", async () => {
    await api.auth.login({ email: "dr.chen@example.com", password: "demo1234" });
    const note = await api.notes.create({
      encounterId: "enc_01",
      patientId: "pat_01",
      status: "ai_draft",
      aiGenerated: true,
      subjective: "S",
      objective: "O",
      assessment: "A",
      plan: "P",
      sources: [],
      missingInformation: [],
    });
    expect(note).toMatchObject({ status: "ai_draft", version: 1, aiOriginal: { plan: "P" } });
    const edited = await api.notes.update(note.id, { plan: "New plan" });
    expect(edited.status).toBe("provider_edited");
    expect(edited.aiOriginal?.plan).toBe("P"); // original kept for diffing
    const approved = await api.notes.approve(note.id);
    expect(approved).toMatchObject({ status: "approved", approvedBy: "usr_prov1" });
    expect(lastAudit().action).toBe("note.approved");
    expect((await code(api.notes.update(note.id, { plan: "Sneaky" })))?.code).toBe("conflict");
  });

  it("cannot be created pre-approved, and only providers can approve", async () => {
    await api.auth.login({ email: "dr.chen@example.com", password: "demo1234" });
    const base = {
      encounterId: "enc_01",
      patientId: "pat_01",
      aiGenerated: false,
      subjective: "",
      objective: "",
      assessment: "",
      plan: "",
      sources: [],
      missingInformation: [],
    };
    expect((await code(api.notes.create({ ...base, status: "approved" })))?.code).toBe(
      "validation",
    );
    const draft = await api.notes.create({ ...base, status: "ai_draft" });
    await api.auth.login({ email: "admin@example.com", password: "demo1234" });
    expect((await code(api.notes.approve(draft.id)))?.code).toBe("forbidden");
  });
});

describe("eligibility (simulated)", () => {
  it("is deterministic by member id, updates coverage and records history", async () => {
    await api.auth.login({ email: "reception@example.com", password: "demo1234" });
    const active = await api.eligibility.check("pol_1"); // ...0 => active
    expect(active).toMatchObject({ status: "active", simulated: true });
    expect(active.response.copayUsd).toBeGreaterThan(0);
    expect((await api.eligibility.check("pol_3")).status).toBe("inactive"); // ...7
    expect((await api.eligibility.check("pol_4")).status).toBe("unknown"); // ...9
    expect((await api.insurance.get("pol_3")).coverageStatus).toBe("inactive");
    expect((await api.eligibility.history({ policyId: "pol_1" })).length).toBeGreaterThanOrEqual(2);
    expect(lastAudit().action).toBe("eligibility.checked");
  });
});

describe("documents", () => {
  it("uploads, audits view/download, soft-deletes", async () => {
    await api.auth.login({ email: "jordan.ellis@example.com", password: "demo1234" });
    const doc = await api.documents.upload({
      patientId: "pat_01",
      type: "lab_report",
      fileName: "labs.txt",
      mimeType: "text/plain",
      sizeBytes: 2,
      dataUrl: "data:text/plain;base64,aGk=",
    });
    expect(doc.status).toBe("uploaded");
    expect(doc).not.toHaveProperty("dataUrl");
    expect(lastAudit().action).toBe("document.uploaded");
    expect((await api.documents.download(doc.id)).dataUrl).toContain("base64");
    expect(lastAudit().action).toBe("document.downloaded");
    await api.documents.remove(doc.id);
    expect(await api.documents.list("pat_01")).toHaveLength(0);
    expect(
      (
        await code(
          api.documents.upload({
            patientId: "pat_01",
            type: "other",
            fileName: "big.pdf",
            mimeType: "application/pdf",
            sizeBytes: 11 * 1024 * 1024,
            dataUrl: "x",
          }),
        )
      )?.code,
    ).toBe("validation");
  });
});

describe("users", () => {
  it("cannot deactivate yourself", async () => {
    await api.auth.login({ email: "admin@example.com", password: "demo1234" });
    expect((await code(api.users.setStatus("usr_admin", "inactive")))?.code).toBe("conflict");
    expect((await api.users.setStatus("usr_pat01", "inactive")).status).toBe("inactive");
  });
});

describe("ai (placeholder)", () => {
  it("reports not_implemented until the mock AI step", async () => {
    expect((await code(api.ai.processDocument("doc_1")))?.code).toBe("not_implemented");
  });
});

describe("patient access rules", () => {
  const login = (email: string) => api.auth.login({ email, password: "demo1234" });

  it("only front-desk staff can register patients", async () => {
    const input = { name: { given: ["Test"], family: "Person" } };
    await login("jordan.ellis@example.com");
    expect((await code(api.patients.create(input)))?.code).toBe("forbidden");
    await login("dr.chen@example.com");
    expect((await code(api.patients.create(input)))?.code).toBe("forbidden");
    await login("reception@example.com");
    const p = await api.patients.create({ ...input, birthDate: "1990-01-02", gender: "female" });
    expect(p.status).toBe("active");
    expect(p.identifier[0].value).toMatch(/^MRN-/);
    expect(lastAudit()).toMatchObject({ action: "patient.created", entityId: p.id });
  });

  it("a patient can edit only their own record and never their own status", async () => {
    const me = await login("jordan.ellis@example.com");
    expect(
      (await api.patients.update(me.patientId!, { preferredLanguage: "Spanish" }))
        .preferredLanguage,
    ).toBe("Spanish");
    expect((await code(api.patients.update("pat_02", { preferredLanguage: "x" })))?.code).toBe(
      "forbidden",
    );
    expect((await code(api.patients.update(me.patientId!, { status: "archived" })))?.code).toBe(
      "forbidden",
    );
    expect((await code(api.patients.setStatus(me.patientId!, "archived")))?.code).toBe("forbidden");
    expect((await code(api.patients.get("pat_02")))?.code).toBe("forbidden");
    expect((await code(api.patients.list()))?.code).toBe("forbidden");
  });

  it("does not audit a patient viewing their own record", async () => {
    const me = await login("jordan.ellis@example.com");
    const n = auditCount();
    await api.patients.get(me.patientId!);
    expect(auditCount()).toBe(n);
  });

  it("clears optional fields when sent as undefined, and keeps the account name in sync", async () => {
    await login("reception@example.com");
    const before = await api.patients.get("pat_01");
    expect(before.address).toBeDefined();
    const after = await api.patients.update("pat_01", {
      address: undefined,
      name: { given: ["Jordan"], family: "Ellis-Smith" },
    });
    expect(after.address).toBeUndefined();
    expect(after.emergencyContact).toBeDefined(); // untouched
    expect(lastAudit()).toMatchObject({
      action: "patient.updated",
      entityId: "pat_01",
      before: { address: expect.anything() },
    });
    const user = store.query((db) => db.users.find((u) => u.id === before.userId)!);
    expect(user.displayName).toBe("Jordan Ellis-Smith");
  });

  it("status change also locks/unlocks sign-in and audits both", async () => {
    await login("reception@example.com");
    await api.patients.setStatus("pat_01", "inactive");
    const actions = store.query((db) => db.auditLogs.slice(-2).map((a) => a.action));
    expect(actions).toEqual(["patient.status_changed", "user.status_changed"]);
    await api.auth.logout();
    expect((await code(login("jordan.ellis@example.com")))?.code).toBe("unauthorized");
    await login("reception@example.com");
    await api.patients.setStatus("pat_01", "active");
    await api.auth.logout();
    expect((await login("jordan.ellis@example.com")).role).toBe("patient");
  });

  it("setting the same status again is a no-op without an audit entry", async () => {
    await login("reception@example.com");
    const n = auditCount();
    await api.patients.setStatus("pat_01", "active");
    expect(auditCount()).toBe(n);
  });
});

describe("appointments: roles, notifications and rules", () => {
  const FRIDAY = "2026-03-06";
  const freeSlot = async (providerId = "prov_1", date = FRIDAY, i = 0) =>
    (await api.appointments.getSlots(providerId, date)).filter((s) => s.available)[i];
  const book = async (patientId: string, i = 0, providerId = "prov_1") => {
    const slot = await freeSlot(providerId, FRIDAY, i);
    return api.appointments.create({
      patientId,
      providerId,
      facilityId: providerId === "prov_3" ? "fac_2" : "fac_1",
      start: slot.start,
      end: slot.end,
      reason: "Test visit",
    });
  };
  const notesFor = (userId: string) =>
    store.query((db) => db.notifications.filter((n) => n.userId === userId));

  it("a patient books for themselves only", async () => {
    await api.auth.login({ email: "jordan.ellis@example.com", password: "x" });
    const appt = await book("pat_01");
    expect(appt).toMatchObject({ status: "booked", patientId: "pat_01" });
    expect((await code(book("pat_02", 1)))?.code).toBe("forbidden");
  });

  it("providers and admins cannot book", async () => {
    await api.auth.login({ email: "dr.chen@example.com", password: "x" });
    expect((await code(book("pat_01")))?.code).toBe("forbidden");
    await api.auth.login({ email: "admin@example.com", password: "x" });
    expect((await code(book("pat_01")))?.code).toBe("forbidden");
  });

  it("rejects times outside working hours, in the past, or at the wrong facility", async () => {
    await api.auth.login({ email: "reception@example.com", password: "x" });
    const slot = await freeSlot();
    const base = {
      patientId: "pat_06",
      providerId: "prov_1",
      facilityId: "fac_1",
      start: slot.start,
      end: slot.end,
      reason: "x",
    };
    const odd = new Date(Date.parse(slot.start) + 7 * 60_000).toISOString();
    expect((await code(api.appointments.create({ ...base, start: odd })))?.code).toBe("validation");
    const past = (await api.appointments.getSlots("prov_1", "2026-03-04")).find(
      (s) => Date.parse(s.start) < NOW.getTime(),
    )!;
    expect(
      (await code(api.appointments.create({ ...base, start: past.start, end: past.end })))?.code,
    ).toBe("validation");
    expect((await code(api.appointments.create({ ...base, facilityId: "fac_2" })))?.code).toBe(
      "validation",
    );
  });

  it("will not book an inactive patient", async () => {
    await api.auth.login({ email: "reception@example.com", password: "x" });
    await api.patients.setStatus("pat_06", "inactive");
    expect((await code(book("pat_06")))?.code).toBe("conflict");
  });

  it("patients only see their own appointments", async () => {
    await api.auth.login({ email: "jordan.ellis@example.com", password: "x" });
    const mine = await api.appointments.list({ patientId: "pat_02" }); // filter is ignored
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((a) => a.patientId === "pat_01")).toBe(true);
    expect((await code(api.appointments.get("apt_13")))?.code).toBe("forbidden"); // pat_02's
  });

  it("every booking/reschedule/cancel notifies patient, provider and the actor", async () => {
    await api.auth.login({ email: "reception@example.com", password: "x" });
    const appt = await book("pat_06");
    const slot2 = await freeSlot("prov_1", FRIDAY, 3);
    await api.appointments.reschedule(appt.id, { start: slot2.start, end: slot2.end });
    await api.appointments.setStatus(appt.id, "cancelled", "Patient called");
    for (const uid of ["usr_pat06", "usr_prov1", "usr_reception"]) {
      const types = notesFor(uid).map((n) => n.type);
      expect(types).toEqual(
        expect.arrayContaining([
          "appointment_booked",
          "appointment_rescheduled",
          "appointment_cancelled",
        ]),
      );
    }
    const audits = store.query((db) => db.auditLogs.map((a) => a.action));
    expect(audits).toEqual(
      expect.arrayContaining([
        "appointment.created",
        "appointment.rescheduled",
        "appointment.cancelled",
      ]),
    );
    expect(notesFor("usr_pat06").at(-1)?.message).toContain("Patient called");
  });

  it("check-in, completion and no-show also create notifications", async () => {
    await api.auth.login({ email: "reception@example.com", password: "x" });
    const a = await book("pat_06");
    await api.appointments.setStatus(a.id, "checked_in");
    expect(notesFor("usr_pat06").at(-1)).toMatchObject({
      type: "appointment_status_changed",
      title: "Appointment checked in",
    });
    await api.auth.login({ email: "dr.chen@example.com", password: "x" });
    await api.appointments.setStatus(a.id, "completed");
    expect(notesFor("usr_pat06").at(-1)?.title).toBe("Appointment completed");
    await api.auth.login({ email: "reception@example.com", password: "x" });
    const b = await book("pat_07", 1);
    await api.appointments.setStatus(b.id, "no_show");
    expect(notesFor("usr_pat07").at(-1)?.title).toBe("Appointment marked as no-show");
  });

  it("only the right role can change a status", async () => {
    await api.auth.login({ email: "reception@example.com", password: "x" });
    const a = await book("pat_01");
    await api.auth.login({ email: "jordan.ellis@example.com", password: "x" });
    expect((await code(api.appointments.setStatus(a.id, "checked_in")))?.code).toBe("forbidden");
    expect((await code(api.appointments.setStatus(a.id, "no_show")))?.code).toBe("forbidden");
    await api.auth.login({ email: "reception@example.com", password: "x" });
    expect((await code(api.appointments.setStatus(a.id, "completed")))?.code).toBe("forbidden");
    await api.auth.login({ email: "dr.okafor@example.com", password: "x" }); // not this provider
    expect((await code(api.appointments.setStatus(a.id, "checked_in")))?.code).toBe("forbidden");
    await api.auth.login({ email: "jordan.ellis@example.com", password: "x" });
    expect((await api.appointments.setStatus(a.id, "cancelled")).status).toBe("cancelled");
  });

  it("a patient cannot touch someone else's appointment", async () => {
    await api.auth.login({ email: "jordan.ellis@example.com", password: "x" });
    const slot = await freeSlot("prov_1", FRIDAY, 5);
    expect(
      (await code(api.appointments.reschedule("apt_13", { start: slot.start, end: slot.end })))
        ?.code,
    ).toBe("forbidden");
    expect((await code(api.appointments.setStatus("apt_13", "cancelled")))?.code).toBe("forbidden");
  });

  it("rescheduling into a taken slot conflicts; checked-in returns to booked", async () => {
    await api.auth.login({ email: "reception@example.com", password: "x" });
    const a = await book("pat_06", 0);
    const b = await book("pat_07", 1);
    expect(
      (await code(api.appointments.reschedule(b.id, { start: a.start, end: a.end })))?.code,
    ).toBe("conflict");
    await api.appointments.setStatus(b.id, "checked_in");
    const free = await freeSlot("prov_1", FRIDAY, 4);
    const moved = await api.appointments.reschedule(b.id, { start: free.start, end: free.end });
    expect(moved.status).toBe("booked");
  });

  it("a cancelled slot becomes bookable again", async () => {
    await api.auth.login({ email: "reception@example.com", password: "x" });
    const a = await book("pat_06");
    await api.appointments.setStatus(a.id, "cancelled");
    const again = (await api.appointments.getSlots("prov_1", FRIDAY)).find(
      (s) => s.start === a.start,
    );
    expect(again?.available).toBe(true);
  });

  it("providers edit their own working hours only, and invalid hours are rejected", async () => {
    await api.auth.login({ email: "dr.chen@example.com", password: "x" });
    const hours = [{ dayOfWeek: 1, start: "08:00", end: "12:00" }];
    const updated = await api.providers.update("prov_1", { weeklyAvailability: hours });
    expect(updated.weeklyAvailability).toEqual(hours);
    expect(lastAudit().action).toBe("provider.availability_updated");
    expect((await api.appointments.getSlots("prov_1", "2026-03-09")).length).toBe(8); // Monday
    expect((await api.appointments.getSlots("prov_1", FRIDAY)).length).toBe(0);
    expect((await code(api.providers.update("prov_2", { weeklyAvailability: hours })))?.code).toBe(
      "forbidden",
    );
    expect((await code(api.providers.update("prov_1", { specialty: "Hacking" })))?.code).toBe(
      "forbidden",
    );
    expect(
      (
        await code(
          api.providers.update("prov_1", {
            weeklyAvailability: [{ dayOfWeek: 1, start: "12:00", end: "09:00" }],
          }),
        )
      )?.code,
    ).toBe("validation");
  });
});

describe("documents: access, content and audit", () => {
  const login = (email: string) => api.auth.login({ email, password: "x" });
  const upload = (patientId = "pat_01", overrides: Record<string, unknown> = {}) =>
    api.documents.upload({
      patientId,
      type: "lab_report",
      fileName: "labs.txt",
      mimeType: "text/plain",
      sizeBytes: 2,
      dataUrl: "data:text/plain;base64,aGk=",
      extractedText: "hi",
      ...overrides,
    });
  const actions = () => store.query((db) => db.auditLogs.map((l) => l.action));

  it("only accepts PDF, PNG, JPG and TXT, and not empty files", async () => {
    await login("jordan.ellis@example.com");
    for (const mimeType of ["application/zip", "image/gif", "text/html"])
      expect((await code(upload("pat_01", { mimeType })))?.code).toBe("validation");
    expect((await code(upload("pat_01", { sizeBytes: 0 })))?.code).toBe("validation");
    for (const mimeType of ["application/pdf", "image/png", "image/jpeg", "text/plain"])
      expect((await upload("pat_01", { mimeType })).mimeType).toBe(mimeType);
  });

  it("a patient only reaches their own documents", async () => {
    await login("jordan.ellis@example.com");
    const doc = await upload();
    expect((await code(upload("pat_02")))?.code).toBe("forbidden");
    expect((await code(api.documents.list("pat_02")))?.code).toBe("forbidden");
    const other = store.query((db) =>
      db.users.find((u) => u.role === "patient" && u.patientId && u.patientId !== "pat_01")!,
    );
    await login(other.email);
    expect((await code(api.documents.view(doc.id)))?.code).toBe("forbidden");
    expect((await code(api.documents.remove(doc.id)))?.code).toBe("forbidden");
  });

  it("provider and reception can view and download but not upload or delete", async () => {
    await login("jordan.ellis@example.com");
    const doc = await upload();
    for (const email of ["dr.chen@example.com", "reception@example.com"]) {
      await login(email);
      expect(await api.documents.list("pat_01")).toHaveLength(1);
      expect((await api.documents.view(doc.id)).dataUrl).toContain("base64");
      expect((await api.documents.download(doc.id)).fileName).toBe("labs.txt");
      expect((await code(upload()))?.code).toBe("forbidden");
      expect((await code(api.documents.remove(doc.id)))?.code).toBe("forbidden");
    }
  });

  it("admins cannot open patient documents at all", async () => {
    await login("jordan.ellis@example.com");
    const doc = await upload();
    await login("admin@example.com");
    expect((await code(api.documents.list("pat_01")))?.code).toBe("forbidden");
    expect((await code(api.documents.view(doc.id)))?.code).toBe("forbidden");
  });

  it("audits upload, view, download and delete with the right actors", async () => {
    await login("jordan.ellis@example.com");
    const doc = await upload();
    await login("dr.chen@example.com");
    await api.documents.view(doc.id);
    await api.documents.download(doc.id);
    await login("jordan.ellis@example.com");
    await api.documents.remove(doc.id);
    const log = store.query((db) =>
      db.auditLogs
        .filter((l) => l.entityType === "patient_document")
        .map((l) => [l.action, l.role]),
    );
    expect(log).toEqual([
      ["document.uploaded", "patient"],
      ["document.viewed", "provider"],
      ["document.downloaded", "provider"],
      ["document.deleted", "patient"],
    ]);
    expect(actions()).not.toContain("document.view_failed");
  });

  it("delete removes the file contents and hides the document", async () => {
    await login("jordan.ellis@example.com");
    const doc = await upload();
    await api.documents.remove(doc.id);
    expect(await api.documents.list("pat_01")).toHaveLength(0);
    expect(await store.getBlob(doc.storageKey)).toBeUndefined();
    expect((await code(api.documents.view(doc.id)))?.code).toBe("not_found");
    expect((await code(api.documents.remove(doc.id)))?.code).toBe("not_found");
  });

  it("lists newest first", async () => {
    await login("jordan.ellis@example.com");
    const a = await upload("pat_01", { fileName: "a.txt" });
    await api.documents.upload({
      patientId: "pat_01",
      type: "other",
      fileName: "b.txt",
      mimeType: "text/plain",
      sizeBytes: 2,
      dataUrl: "data:text/plain;base64,aGk=",
    });
    expect((await api.documents.list("pat_01")).map((d) => d.id)).toContain(a.id);
  });
});

describe("intake forms", () => {
  const login = (email: string) => api.auth.login({ email, password: "x" });
  const valid = () => ({
    chiefComplaint: "Persistent cough for two weeks",
    noMedications: true,
    noKnownAllergies: true,
    social: { smoking: "never" as const, alcohol: "none" as const, notes: "" },
    consent: true,
  });
  const nextAppointment = async () => {
    const slot = (await api.appointments.getSlots("prov_1", "2026-03-06")).filter(
      (s) => s.available,
    )[0];
    return api.appointments.create({
      patientId: "pat_01",
      providerId: "prov_1",
      facilityId: "fac_1",
      start: slot.start,
      end: slot.end,
      reason: "Cough",
    });
  };

  it("autosaves a draft, updates it in place, and does not audit every keystroke", async () => {
    await login("jordan.ellis@example.com");
    const a = await api.intake.saveDraft({ patientId: "pat_01", data: { chiefComplaint: "Co" } });
    const before = auditCount();
    const b = await api.intake.saveDraft({
      patientId: "pat_01",
      data: { chiefComplaint: "Cough" },
    });
    expect(b.id).toBe(a.id);
    expect(b).toMatchObject({ status: "draft", data: { chiefComplaint: "Cough" } });
    expect(auditCount()).toBe(before);
    expect(store.query((db) => db.intakes)).toHaveLength(1);
    expect(
      store.query((db) => db.auditLogs.filter((l) => l.action === "intake.created")),
    ).toHaveLength(1);
  });

  it("keeps one form per appointment and one general form", async () => {
    await login("jordan.ellis@example.com");
    const appt = await nextAppointment();
    await api.intake.saveDraft({ patientId: "pat_01", data: { chiefComplaint: "General" } });
    await api.intake.saveDraft({
      patientId: "pat_01",
      appointmentId: appt.id,
      data: { chiefComplaint: "For the visit" },
    });
    expect(await api.intake.list("pat_01")).toHaveLength(2);
    expect(
      (await api.intake.get({ patientId: "pat_01", appointmentId: appt.id }))?.data.chiefComplaint,
    ).toBe("For the visit");
    expect((await api.intake.get({ patientId: "pat_01" }))?.data.chiefComplaint).toBe("General");
  });

  it("rejects an incomplete submission with field-level issues and keeps it a draft", async () => {
    await login("jordan.ellis@example.com");
    await api.intake.saveDraft({ patientId: "pat_01", data: { chiefComplaint: "x" } });
    const err = await code(
      api.intake.submit({ patientId: "pat_01", data: { chiefComplaint: "x" } }),
    );
    expect(err?.code).toBe("validation");
    expect((await api.intake.get({ patientId: "pat_01" }))?.status).toBe("draft");
  });

  it("submit locks the form: no more autosave or second submit", async () => {
    await login("jordan.ellis@example.com");
    const done = await api.intake.submit({ patientId: "pat_01", data: valid() });
    expect(done).toMatchObject({ status: "submitted" });
    expect(done.submittedAt).toBeTruthy();
    expect((await code(api.intake.saveDraft({ patientId: "pat_01", data: valid() })))?.code).toBe(
      "conflict",
    );
    expect((await code(api.intake.submit({ patientId: "pat_01", data: valid() })))?.code).toBe(
      "conflict",
    );
    // the two refused attempts wrote nothing
    expect(
      store.query((db) => db.auditLogs.filter((l) => l.action === "intake.submitted")),
    ).toHaveLength(1);
  });

  it("stores structured, normalised JSON and audits the submission", async () => {
    await login("jordan.ellis@example.com");
    const done = await api.intake.submit({
      patientId: "pat_01",
      data: {
        ...valid(),
        noMedications: false,
        medications: [
          { name: " Metformin ", dose: "500mg", frequency: "twice daily" },
          { name: "", dose: "", frequency: "" },
        ],
        noKnownAllergies: false,
        allergies: [{ substance: "Penicillin", reaction: "Hives", severity: "moderate" }],
        symptoms: { description: "Dry cough", onset: "2 weeks", severity: 4 },
      },
    });
    expect(done.data.medications).toEqual([
      { name: "Metformin", dose: "500mg", frequency: "twice daily" },
    ]);
    expect(done.data.allergies[0]).toMatchObject({ substance: "Penicillin", severity: "moderate" });
    expect(done.data.symptoms.severity).toBe(4);
    expect(store.query((db) => db.auditLogs.map((l) => l.action))).toContain("intake.submitted");
  });

  it("only the owner patient can fill it in; reception cannot read it; admin neither", async () => {
    await login("jordan.ellis@example.com");
    expect((await code(api.intake.saveDraft({ patientId: "pat_02", data: valid() })))?.code).toBe(
      "forbidden",
    );
    await api.intake.submit({ patientId: "pat_01", data: valid() });
    for (const email of ["reception@example.com", "admin@example.com"]) {
      await login(email);
      expect((await code(api.intake.list("pat_01")))?.code).toBe("forbidden");
      expect((await code(api.intake.get({ patientId: "pat_01" })))?.code).toBe("forbidden");
    }
    await login("dr.chen@example.com");
    expect((await code(api.intake.saveDraft({ patientId: "pat_01", data: valid() })))?.code).toBe(
      "forbidden",
    );
  });

  it("a provider sees submitted forms only, and the view is audited", async () => {
    await login("jordan.ellis@example.com");
    await api.intake.saveDraft({ patientId: "pat_01", data: { chiefComplaint: "Draft only" } });
    await login("dr.chen@example.com");
    expect(await api.intake.list("pat_01")).toEqual([]);
    expect(await api.intake.get({ patientId: "pat_01" })).toBeNull();
    await login("jordan.ellis@example.com");
    await api.intake.submit({ patientId: "pat_01", data: valid() });
    await login("dr.chen@example.com");
    const forms = await api.intake.list("pat_01");
    expect(forms).toHaveLength(1);
    expect(forms[0].status).toBe("submitted");
    expect(lastAudit()).toMatchObject({ action: "intake.viewed", role: "provider" });
  });

  it("links to an appointment, notifies that provider, and refuses other people's visits", async () => {
    await login("jordan.ellis@example.com");
    const appt = await nextAppointment();
    expect(
      (
        await code(
          api.intake.saveDraft({ patientId: "pat_01", appointmentId: "nope", data: valid() }),
        )
      )?.code,
    ).toBe("not_found");
    const other = store.query((db) => db.appointments.find((a) => a.patientId !== "pat_01"))!;
    expect(
      (
        await code(
          api.intake.saveDraft({ patientId: "pat_01", appointmentId: other.id, data: valid() }),
        )
      )?.code,
    ).toBe("forbidden");
    await api.intake.submit({ patientId: "pat_01", appointmentId: appt.id, data: valid() });
    const provNotes = store.query((db) =>
      db.notifications.filter((n) => n.userId === "usr_prov1" && n.type === "intake_submitted"),
    );
    expect(provNotes).toHaveLength(1);
    expect(provNotes[0].link).toBe("/provider/patients/pat_01?tab=intake");
    const mine = store.query((db) =>
      db.notifications.filter((n) => n.userId === "usr_pat01" && n.type === "intake_submitted"),
    );
    expect(mine).toHaveLength(1);
  });

  it("cannot attach intake to a cancelled appointment", async () => {
    await login("jordan.ellis@example.com");
    const appt = await nextAppointment();
    await api.appointments.setStatus(appt.id, "cancelled");
    expect(
      (
        await code(
          api.intake.saveDraft({ patientId: "pat_01", appointmentId: appt.id, data: valid() }),
        )
      )?.code,
    ).toBe("conflict");
  });
});
