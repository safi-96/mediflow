import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  ClipboardList,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  Stethoscope,
  UserCog,
  UserRound,
  Users,
  ScrollText,
  ShieldPlus,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/types";
import { can, type Permission } from "./rbac";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Short description, also used by placeholder pages. */
  description: string;
  /** Which prompt/step builds the real page (shown on placeholders). */
  builtIn: string;
  /** Item is hidden unless the role has this permission. */
  permission?: Permission;
}

/** Role-specific sidebar navigation. Every href here has a page (placeholder or real). */
export const NAV: Record<Role, NavItem[]> = {
  patient: [
    {
      label: "Dashboard",
      href: "/portal",
      icon: LayoutDashboard,
      description: "Your health overview at a glance.",
      builtIn: "Prompt 2",
    },
    {
      label: "My appointments",
      href: "/portal/appointments",
      icon: CalendarCheck,
      description: "Upcoming visits and appointment history.",
      builtIn: "Prompt 4",
      permission: "appointment.view_own",
    },
    {
      label: "Book appointment",
      href: "/portal/appointments/new",
      icon: CalendarPlus,
      description: "Choose a provider, date and time.",
      builtIn: "Prompt 4",
      permission: "appointment.book_own",
    },
    {
      label: "Intake form",
      href: "/portal/intake",
      icon: ClipboardList,
      description: "Tell your care team about your health.",
      builtIn: "Prompt 5",
      permission: "intake.complete_own",
    },
    {
      label: "Documents",
      href: "/portal/documents",
      icon: FileText,
      description: "Upload and view your medical documents.",
      builtIn: "Prompt 5",
      permission: "document.upload_own",
    },
    {
      label: "Insurance",
      href: "/portal/insurance",
      icon: ShieldPlus,
      description: "Your insurance policies and coverage status.",
      builtIn: "Prompt 8",
      permission: "insurance.view_own",
    },
    {
      label: "My profile",
      href: "/portal/profile",
      icon: UserRound,
      description: "Your demographic and contact information.",
      builtIn: "Prompt 3",
      permission: "patient.view_own",
    },
  ],
  provider: [
    {
      label: "Dashboard",
      href: "/provider",
      icon: LayoutDashboard,
      description: "Today's schedule and notes awaiting review.",
      builtIn: "Prompt 7",
    },
    {
      label: "Appointments",
      href: "/provider/appointments",
      icon: CalendarCheck,
      description: "Your calendar and appointment actions.",
      builtIn: "Prompt 4",
      permission: "appointment.view_provider_schedule",
    },
    {
      label: "Patients",
      href: "/provider/patients",
      icon: Users,
      description: "Patients you care for, with records and AI summaries.",
      builtIn: "Prompt 7",
      permission: "clinical.view",
    },
    {
      label: "Availability",
      href: "/provider/availability",
      icon: CalendarClock,
      description: "Set your working hours.",
      builtIn: "Prompt 4",
      permission: "availability.manage_own",
    },
  ],
  receptionist: [
    {
      label: "Dashboard",
      href: "/reception",
      icon: LayoutDashboard,
      description: "Front-desk overview.",
      builtIn: "Prompt 2",
    },
    {
      label: "Patients",
      href: "/reception/patients",
      icon: Users,
      description: "Search, register and update patients.",
      builtIn: "Prompt 3",
      permission: "patient.search",
    },
    {
      label: "Appointments",
      href: "/reception/appointments",
      icon: CalendarCheck,
      description: "Schedule, reschedule and check in patients.",
      builtIn: "Prompt 4",
      permission: "appointment.view_all",
    },
    {
      label: "Insurance",
      href: "/reception/insurance",
      icon: ShieldPlus,
      description: "Capture policies and run eligibility checks (simulated).",
      builtIn: "Prompt 8",
      permission: "insurance.view",
    },
  ],
  admin: [
    {
      label: "Dashboard",
      href: "/admin",
      icon: LayoutDashboard,
      description: "System overview.",
      builtIn: "Prompt 2",
    },
    {
      label: "Users",
      href: "/admin/users",
      icon: UserCog,
      description: "Create users, change roles, deactivate accounts.",
      builtIn: "Prompt 9",
      permission: "user.manage",
    },
    {
      label: "Providers",
      href: "/admin/providers",
      icon: Stethoscope,
      description: "Configure providers and facilities.",
      builtIn: "Prompt 9",
      permission: "provider.configure",
    },
    {
      label: "Permissions",
      href: "/admin/permissions",
      icon: ShieldCheck,
      description: "Role and permission matrix.",
      builtIn: "Prompt 9",
      permission: "permission.manage",
    },
    {
      label: "Audit log",
      href: "/admin/audit",
      icon: ScrollText,
      description: "Access history, modifications and user activity.",
      builtIn: "Prompt 9",
      permission: "audit.view",
    },
  ],
};

/** Nav items a role can actually see (filtered through `can`). */
export function navFor(role: Role): NavItem[] {
  return NAV[role].filter((item) => !item.permission || can(role, item.permission));
}

/** Find the nav item (any role) for an href, used by placeholder pages. */
export function findNavItem(href: string): NavItem | undefined {
  return Object.values(NAV)
    .flat()
    .find((i) => i.href === href);
}

/** The nav item to highlight: the one with the longest href that matches the current path. */
export function activeNavHref(items: NavItem[], pathname: string): string | undefined {
  return items
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
