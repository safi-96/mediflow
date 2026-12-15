import type { AuditLog, Role } from "@/types";
import type { Db } from "./db";
import { newId } from "./ids";

/** Who performed an action. `null` actor => system / unauthenticated. */
export interface Actor {
  id: string | null;
  name: string;
  role: Role | null;
}

export interface AuditInput {
  /** e.g. "patient.updated", "document.viewed", "note.approved" */
  action: string;
  entityType: string;
  entityId: string;
  /** Short human-readable line. Never put full clinical text here. */
  summary: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}

export const SYSTEM_ACTOR: Actor = { id: null, name: "System", role: null };

/** Resolve the actor from the current mock session. */
export function actorFromSession(db: Pick<Db, "session" | "users">): Actor | null {
  if (!db.session) return null;
  const user = db.users.find((u) => u.id === db.session!.userId);
  if (!user) return null;
  return { id: user.id, name: user.displayName, role: user.role };
}

/**
 * THE central audit helper. Every mutating mock call (and sensitive read) goes through here.
 * Appends to `db.auditLogs` and returns the entry.
 */
export function recordAudit(
  db: Pick<Db, "auditLogs">,
  actor: Actor | null,
  input: AuditInput,
  now: Date = new Date(),
): AuditLog {
  const a = actor ?? SYSTEM_ACTOR;
  const entry: AuditLog = {
    id: newId("aud"),
    timestamp: now.toISOString(),
    userId: a.id,
    userName: a.name,
    role: a.role,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    summary: input.summary,
    ...(input.before ? { before: input.before } : {}),
    ...(input.after ? { after: input.after } : {}),
  };
  db.auditLogs.push(entry);
  return entry;
}

const isPlain = (v: unknown) => v !== null && typeof v === "object";

/**
 * Compare two records and return only the top-level fields that changed (for before/after).
 * Returns `null` when nothing changed. Long strings are truncated so logs never carry full notes.
 */
export function changedFields(
  before: object,
  after: object,
): { before: Record<string, unknown>; after: Record<string, unknown> } | null {
  const b = before as Record<string, unknown>;
  const a = after as Record<string, unknown>;
  const outBefore: Record<string, unknown> = {};
  const outAfter: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  for (const key of keys) {
    if (key === "updatedAt") continue;
    const bv = b[key];
    const av = a[key];
    const same = isPlain(bv) || isPlain(av) ? JSON.stringify(bv) === JSON.stringify(av) : bv === av;
    if (same) continue;
    outBefore[key] = shorten(bv);
    outAfter[key] = shorten(av);
  }
  return Object.keys(outAfter).length || Object.keys(outBefore).length
    ? { before: outBefore, after: outAfter }
    : null;
}

function shorten(v: unknown): unknown {
  if (typeof v === "string" && v.length > 80) return `${v.slice(0, 77)}...`;
  return v;
}
