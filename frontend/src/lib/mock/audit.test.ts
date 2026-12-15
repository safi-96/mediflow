import { describe, expect, it } from "vitest";
import type { AuditLog } from "@/types";
import { actorFromSession, changedFields, recordAudit, SYSTEM_ACTOR } from "./audit";

const fixedNow = new Date("2026-03-01T10:00:00.000Z");

describe("recordAudit", () => {
  it("appends an entry with who/role/action/entity/timestamp", () => {
    const db = { auditLogs: [] as AuditLog[] };
    const entry = recordAudit(
      db,
      { id: "usr_1", name: "Dr. Test", role: "provider" },
      {
        action: "patient.updated",
        entityType: "patient",
        entityId: "pat_1",
        summary: "Updated",
        before: { a: 1 },
        after: { a: 2 },
      },
      fixedNow,
    );
    expect(db.auditLogs).toHaveLength(1);
    expect(entry).toMatchObject({
      userId: "usr_1",
      userName: "Dr. Test",
      role: "provider",
      action: "patient.updated",
      entityType: "patient",
      entityId: "pat_1",
      timestamp: "2026-03-01T10:00:00.000Z",
      before: { a: 1 },
      after: { a: 2 },
    });
    expect(entry.id).toMatch(/^aud_/);
  });

  it("falls back to the System actor when nobody is logged in", () => {
    const db = { auditLogs: [] as AuditLog[] };
    const entry = recordAudit(
      db,
      null,
      { action: "auth.login_failed", entityType: "user", entityId: "-", summary: "x" },
      fixedNow,
    );
    expect(entry.userId).toBeNull();
    expect(entry.role).toBeNull();
    expect(entry.userName).toBe(SYSTEM_ACTOR.name);
    expect(entry).not.toHaveProperty("before");
  });
});

describe("actorFromSession", () => {
  const users = [{ id: "u1", displayName: "Ann", role: "admin" }] as never;
  it("resolves the logged-in user", () => {
    expect(actorFromSession({ session: { userId: "u1" }, users })).toEqual({
      id: "u1",
      name: "Ann",
      role: "admin",
    });
  });
  it("returns null without a session or for an unknown user", () => {
    expect(actorFromSession({ session: null, users })).toBeNull();
    expect(actorFromSession({ session: { userId: "nope" }, users })).toBeNull();
  });
});

describe("changedFields", () => {
  it("returns only the changed top-level fields", () => {
    const diff = changedFields({ a: 1, b: "x", c: { n: 1 } }, { a: 1, b: "y", c: { n: 2 } });
    expect(diff).toEqual({ before: { b: "x", c: { n: 1 } }, after: { b: "y", c: { n: 2 } } });
  });
  it("returns null when nothing changed (ignores updatedAt)", () => {
    expect(changedFields({ a: 1, updatedAt: "1" }, { a: 1, updatedAt: "2" })).toBeNull();
  });
  it("truncates long text so audit logs never carry full clinical notes", () => {
    const long = "x".repeat(500);
    const diff = changedFields({ plan: "" }, { plan: long });
    expect((diff!.after.plan as string).length).toBeLessThan(100);
  });
});
