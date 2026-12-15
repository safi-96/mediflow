import type { Role } from "@/types";

/**
 * SINGLE SOURCE OF TRUTH for role-based access in the UI.
 * - `PERMISSIONS` is the role x permission matrix used by `can()`.
 * - `ROUTE_AREAS` says which roles may open which URL area.
 * The backend (Phase 3) re-implements the same matrix server-side; keep them in sync.
 */

export const PERMISSIONS = {
  // ---- patient records
  "patient.view_own": ["patient"],
  "patient.edit_own": ["patient"],
  "patient.view_any": ["provider", "receptionist", "admin"],
  "patient.register": ["receptionist"],
  "patient.edit_demographics": ["receptionist"],
  "patient.change_status": ["receptionist", "admin"],
  "patient.search": ["provider", "receptionist", "admin"],

  // ---- appointments
  "appointment.book_own": ["patient"],
  "appointment.view_own": ["patient"],
  "appointment.schedule_for_patient": ["receptionist"],
  "appointment.view_all": ["receptionist", "admin"],
  "appointment.view_provider_schedule": ["provider"],
  "appointment.update_status": ["provider", "receptionist"],
  "appointment.check_in": ["receptionist", "provider"],
  "availability.manage_own": ["provider"],

  // ---- documents & intake
  "intake.complete_own": ["patient"],
  "intake.view": ["provider"],
  "document.upload_own": ["patient"],
  "document.view_own": ["patient"],
  "document.view_patient": ["provider", "receptionist"],

  // ---- clinical records
  "encounter.create": ["provider"],
  "encounter.view": ["provider"],
  "clinical.view": ["provider"],
  "clinical.edit": ["provider"],
  "note.edit": ["provider"],
  "note.approve": ["provider"],

  // ---- AI-assisted documentation (always a draft until a provider approves)
  "ai.view_summary": ["provider"],
  "ai.generate_draft": ["provider"],

  // ---- insurance & eligibility (simulated)
  "insurance.view_own": ["patient"],
  "insurance.edit_own": ["patient"],
  "insurance.view": ["provider", "receptionist", "admin"],
  "insurance.edit": ["receptionist", "admin"],
  "eligibility.check": ["receptionist", "admin"],
  "eligibility.view": ["provider", "receptionist", "admin"],

  // ---- administration & security
  "user.manage": ["admin"],
  "provider.configure": ["admin"],
  "permission.manage": ["admin"],
  "audit.view": ["admin"],
  "notification.view_own": ["patient", "provider", "receptionist", "admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_ROLES: readonly Role[] = ["patient", "provider", "receptionist", "admin"];

export const ROLE_LABELS: Record<Role, string> = {
  patient: "Patient",
  provider: "Provider",
  receptionist: "Receptionist",
  admin: "Administrator",
};

/** Default landing page for each role. */
export const ROLE_HOME: Record<Role, string> = {
  patient: "/portal",
  provider: "/provider",
  receptionist: "/reception",
  admin: "/admin",
};

/** Which roles may open each URL area. The route-group layouts enforce this with <RequireRole>. */
export const ROUTE_AREAS: ReadonlyArray<{ prefix: string; roles: readonly Role[] }> = [
  { prefix: "/portal", roles: ["patient"] },
  { prefix: "/provider", roles: ["provider"] },
  { prefix: "/reception", roles: ["receptionist"] },
  { prefix: "/admin", roles: ["admin"] },
];

/** True if `role` may use `permission`. Unknown role/permission => false. */
export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export function canAny(role: Role | null | undefined, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

/** All permissions granted to a role (handy for the admin permissions matrix later). */
export function permissionsFor(role: Role): Permission[] {
  return (Object.keys(PERMISSIONS) as Permission[]).filter((p) => can(role, p));
}

/** Can this role open this URL? URLs outside the protected areas (e.g. "/", "/login") are public. */
export function canAccessPath(role: Role | null | undefined, pathname: string): boolean {
  const area = ROUTE_AREAS.find(
    (a) => pathname === a.prefix || pathname.startsWith(`${a.prefix}/`),
  );
  if (!area) return true;
  return !!role && area.roles.includes(role);
}

/**
 * Validates a `?next=` redirect target: must be an internal path the role may open.
 * Prevents open redirects (e.g. "//evil.com") and sending a user to a page they cannot see.
 */
export function safeNextPath(next: string | null | undefined, role: Role): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\"))
    return ROLE_HOME[role];
  return canAccessPath(role, next) ? next : ROLE_HOME[role];
}
