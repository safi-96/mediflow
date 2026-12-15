import { describe, expect, it } from "vitest";
import type { Role } from "@/types";
import { NAV, activeNavHref, navFor } from "./nav";
import {
  ALL_ROLES,
  PERMISSIONS,
  ROLE_HOME,
  ROUTE_AREAS,
  can,
  canAccessPath,
  canAny,
  permissionsFor,
  safeNextPath,
  type Permission,
} from "./rbac";

describe("can()", () => {
  it("grants and denies per the matrix", () => {
    expect(can("provider", "note.approve")).toBe(true);
    expect(can("admin", "note.approve")).toBe(false);
    expect(can("receptionist", "note.approve")).toBe(false);
    expect(can("patient", "note.approve")).toBe(false);
    expect(can("admin", "audit.view")).toBe(true);
    expect(can("provider", "audit.view")).toBe(false);
    expect(can("patient", "patient.view_any")).toBe(false);
    expect(can("receptionist", "patient.register")).toBe(true);
  });

  it("denies everything when there is no role", () => {
    for (const p of Object.keys(PERMISSIONS) as Permission[]) {
      expect(can(null, p)).toBe(false);
      expect(can(undefined, p)).toBe(false);
    }
  });

  it("only lists known roles in the matrix", () => {
    for (const roles of Object.values(PERMISSIONS)) {
      for (const r of roles) expect(ALL_ROLES).toContain(r);
    }
  });

  it("keeps clinical and AI permissions away from non-clinical roles", () => {
    for (const p of [
      "clinical.view",
      "clinical.edit",
      "note.edit",
      "note.approve",
      "ai.view_summary",
      "encounter.create",
    ] as const) {
      expect(can("patient", p)).toBe(false);
      expect(can("receptionist", p)).toBe(false);
      expect(can("admin", p)).toBe(false);
    }
  });

  it("canAny and permissionsFor behave", () => {
    expect(canAny("patient", ["note.approve", "appointment.book_own"])).toBe(true);
    expect(canAny("patient", ["note.approve", "audit.view"])).toBe(false);
    expect(permissionsFor("admin")).toContain("user.manage");
    expect(permissionsFor("admin")).not.toContain("note.approve");
  });
});

describe("route access", () => {
  const cases: [Role, string, boolean][] = [
    ["patient", "/portal", true],
    ["patient", "/portal/appointments/new", true],
    ["patient", "/provider", false],
    ["patient", "/admin/audit", false],
    ["provider", "/provider/patients", true],
    ["provider", "/portal", false],
    ["provider", "/admin", false],
    ["receptionist", "/reception/patients", true],
    ["receptionist", "/provider", false],
    ["admin", "/admin/users", true],
    ["admin", "/portal", false],
    ["admin", "/reception", false],
  ];
  it.each(cases)("%s on %s => %s", (role, path, expected) => {
    expect(canAccessPath(role, path)).toBe(expected);
  });

  it("treats public paths as open and protected paths as closed when logged out", () => {
    expect(canAccessPath(null, "/")).toBe(true);
    expect(canAccessPath(null, "/login")).toBe(true);
    expect(canAccessPath(null, "/portal")).toBe(false);
    expect(canAccessPath(null, "/admin/users")).toBe(false);
  });

  it("does not confuse look-alike prefixes", () => {
    expect(canAccessPath("patient", "/portalx")).toBe(true); // not a protected area
    expect(canAccessPath("patient", "/provider-info")).toBe(true);
    expect(canAccessPath("patient", "/provider/x")).toBe(false);
  });

  it("every role has a home it can open", () => {
    for (const role of ALL_ROLES) expect(canAccessPath(role, ROLE_HOME[role])).toBe(true);
    expect(ROUTE_AREAS.map((a) => a.prefix).sort()).toEqual(Object.values(ROLE_HOME).sort());
  });
});

describe("safeNextPath (open-redirect protection)", () => {
  it("allows internal paths the role may open", () => {
    expect(safeNextPath("/portal/documents", "patient")).toBe("/portal/documents");
  });
  it("falls back to the role home for forbidden or malformed targets", () => {
    expect(safeNextPath("/admin/users", "patient")).toBe("/portal");
    expect(safeNextPath(null, "provider")).toBe("/provider");
    expect(safeNextPath("https://evil.example", "admin")).toBe("/admin");
    expect(safeNextPath("//evil.example", "admin")).toBe("/admin");
    expect(safeNextPath("/\\evil.example", "admin")).toBe("/admin");
    expect(safeNextPath("portal", "patient")).toBe("/portal");
  });
});

describe("navigation", () => {
  it("every role has a different nav", () => {
    const sets = ALL_ROLES.map((r) =>
      navFor(r)
        .map((i) => i.href)
        .join("|"),
    );
    expect(new Set(sets).size).toBe(ALL_ROLES.length);
  });

  it("each nav item lives in its own role's area and is visible to that role", () => {
    for (const role of ALL_ROLES) {
      for (const item of NAV[role]) {
        expect(canAccessPath(role, item.href), `${role} -> ${item.href}`).toBe(true);
        if (item.permission)
          expect(can(role, item.permission), `${role} needs ${item.permission}`).toBe(true);
      }
      expect(navFor(role)).toHaveLength(NAV[role].length); // nothing hidden by mistake
    }
  });

  it("no role's nav links into another role's area", () => {
    for (const role of ALL_ROLES) {
      for (const other of ALL_ROLES.filter((r) => r !== role)) {
        for (const item of NAV[role]) expect(canAccessPath(other, item.href)).toBe(false);
      }
    }
  });

  it("highlights the most specific nav item", () => {
    const items = navFor("patient");
    expect(activeNavHref(items, "/portal")).toBe("/portal");
    expect(activeNavHref(items, "/portal/appointments")).toBe("/portal/appointments");
    expect(activeNavHref(items, "/portal/appointments/new")).toBe("/portal/appointments/new");
    expect(activeNavHref(items, "/portal/appointments/abc")).toBe("/portal/appointments");
    expect(activeNavHref(items, "/elsewhere")).toBeUndefined();
  });
});
