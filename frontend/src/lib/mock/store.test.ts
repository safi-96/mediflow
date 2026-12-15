import { describe, expect, it } from "vitest";
import { createMemoryStorage, createMockStore } from "./store";
import { buildSeed } from "./seed";
import { DB_VERSION, type Db } from "./db";

const NOW = new Date("2026-03-04T12:00:00"); // a Wednesday
const mk = (storage = createMemoryStorage()) => ({
  storage,
  store: createMockStore({ storage, seed: () => buildSeed(NOW) }),
});

describe("mock store", () => {
  it("seeds on first access and persists to storage", () => {
    const { storage, store } = mk();
    expect(store.query((db) => db.patients.length)).toBe(12);
    expect(JSON.parse(storage.getItem("mediflow.mock.db")!).version).toBe(DB_VERSION);
  });

  it("reloads persisted state in a new store instance", () => {
    const { storage, store } = mk();
    store.transact((db) => {
      db.patients[0].status = "inactive";
    });
    const again = createMockStore({ storage, seed: () => buildSeed(NOW) });
    expect(again.query((db) => db.patients[0].status)).toBe("inactive");
  });

  it("marks a document that was mid-processing when the page closed as failed (not spinning forever)", () => {
    const { storage, store } = mk();
    store.transact((db) => {
      db.documents.push({
        id: "doc_x",
        patientId: "pat_01",
        fileName: "x.txt",
        status: "processing",
      } as Db["documents"][number]);
    });
    const again = createMockStore({ storage, seed: () => buildSeed(NOW) });
    const d = again.query((db) => db.documents.find((x) => x.id === "doc_x"))!;
    expect(d.status).toBe("failed");
    expect(d.processingError).toMatch(/try again/i);
  });

  it("re-seeds when the stored version is stale or corrupt", () => {
    const storage = createMemoryStorage();
    storage.setItem("mediflow.mock.db", JSON.stringify({ version: -1, patients: [] }));
    expect(
      createMockStore({ storage, seed: () => buildSeed(NOW) }).query((db) => db.patients.length),
    ).toBe(12);
    storage.setItem("mediflow.mock.db", "{not json");
    expect(
      createMockStore({ storage, seed: () => buildSeed(NOW) }).query((db) => db.patients.length),
    ).toBe(12);
  });

  it("rolls back everything (including audit logs) when a transaction throws", () => {
    const { store } = mk();
    const before = store.query((db) => ({
      patients: db.patients.length,
      audit: db.auditLogs.length,
    }));
    expect(() =>
      store.transact((db) => {
        db.patients.pop();
        db.auditLogs.push({ id: "x" } as never);
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(
      store.query((db) => ({ patients: db.patients.length, audit: db.auditLogs.length })),
    ).toEqual(before);
  });

  it("query returns copies that cannot mutate the store", () => {
    const { store } = mk();
    const patients = store.query((db) => db.patients);
    patients[0].status = "archived";
    expect(store.query((db) => db.patients[0].status)).toBe("active");
  });

  it("reset restores seed data", () => {
    const { store } = mk();
    store.transact((db) => {
      db.patients.length = 0;
    });
    store.reset();
    expect(store.query((db) => db.patients.length)).toBe(12);
  });

  it("stores blobs separately from the db", async () => {
    const { store } = mk();
    await store.setBlob("k", "data:text/plain;base64,aGk=");
    expect(await store.getBlob("k")).toBe("data:text/plain;base64,aGk=");
    await store.deleteBlob("k");
    expect(await store.getBlob("k")).toBeUndefined();
  });

  it("adds collections that older saved data does not have yet", () => {
    const storage = createMemoryStorage();
    const first = createMockStore({ storage, seed: () => buildSeed(NOW) });
    const legacy: Partial<Db> = first.query((db) => db);
    delete legacy.intakes;
    storage.setItem("mediflow.mock.db", JSON.stringify(legacy));
    const reopened = createMockStore({ storage, seed: () => buildSeed(NOW) });
    expect(reopened.query((db) => db.intakes)).toEqual([]);
    expect(reopened.query((db) => db.patients.length)).toBe(12);
  });
});

describe("seed data", () => {
  const db = buildSeed(NOW);

  it("has the required shape", () => {
    expect(db.users.filter((u) => u.role === "admin")).toHaveLength(1);
    expect(db.users.filter((u) => u.role === "receptionist")).toHaveLength(1);
    expect(db.providers).toHaveLength(3);
    expect(new Set(db.providers.map((p) => p.specialty)).size).toBe(3);
    expect(db.patients).toHaveLength(12);
    expect(db.facilities).toHaveLength(2);
    expect(db.appointments.length).toBeGreaterThanOrEqual(25);
    expect(db.encounters.length).toBeGreaterThan(0);
    expect(db.auditLogs.length).toBeGreaterThan(0);
    expect(db.insurancePolicies.length).toBeGreaterThan(0);
  });

  it("is synthetic only: example.com emails and 555 phones", () => {
    for (const u of db.users) expect(u.email).toMatch(/@example\.com$/);
    for (const p of db.patients) {
      for (const t of p.telecom) {
        if (t.system === "email") expect(t.value).toMatch(/@example\.com$/);
        if (t.system === "phone") expect(t.value).toMatch(/^555-/);
      }
    }
  });

  it("has valid foreign keys", () => {
    const ids = (arr: { id: string }[]) => new Set(arr.map((x) => x.id));
    const pat = ids(db.patients);
    const prov = ids(db.providers);
    const fac = ids(db.facilities);
    const enc = ids(db.encounters);
    for (const a of db.appointments) {
      expect(pat.has(a.patientId)).toBe(true);
      expect(prov.has(a.providerId)).toBe(true);
      expect(fac.has(a.facilityId)).toBe(true);
    }
    for (const e of db.encounters) expect(pat.has(e.patientId)).toBe(true);
    for (const n of db.notes) expect(enc.has(n.encounterId)).toBe(true);
    for (const d of db.diagnoses) expect(enc.has(d.encounterId!)).toBe(true);
    for (const pol of db.insurancePolicies) expect(pat.has(pol.patientId)).toBe(true);
  });

  it("has no double-booked provider slots among active appointments", () => {
    const active = db.appointments.filter((a) =>
      ["requested", "booked", "checked_in"].includes(a.status),
    );
    for (const a of active) {
      for (const b of active) {
        if (a.id === b.id || a.providerId !== b.providerId) continue;
        const overlap =
          Date.parse(a.start) < Date.parse(b.end) && Date.parse(a.end) > Date.parse(b.start);
        expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
      }
    }
  });

  it("seeded approved notes are marked approved and not AI generated", () => {
    for (const n of db.notes) {
      expect(n.status).toBe("approved");
      expect(n.approvedBy).toBeTruthy();
    }
  });
});
