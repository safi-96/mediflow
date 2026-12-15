import type { Role } from "@/types";

/** One-click demo accounts (all synthetic, seeded in lib/mock/seed.ts). Any password works. */
export const QUICK_LOGINS: ReadonlyArray<{
  role: Role;
  label: string;
  email: string;
  name: string;
  blurb: string;
}> = [
  {
    role: "patient",
    label: "Patient",
    email: "jordan.ellis@example.com",
    name: "Jordan Ellis",
    blurb: "Book visits, intake, documents",
  },
  {
    role: "provider",
    label: "Provider",
    email: "dr.chen@example.com",
    name: "Dr. Amelia Chen",
    blurb: "Review AI summaries, approve notes",
  },
  {
    role: "receptionist",
    label: "Receptionist",
    email: "reception@example.com",
    name: "Riley Reception",
    blurb: "Register patients, schedule",
  },
  {
    role: "admin",
    label: "Administrator",
    email: "admin@example.com",
    name: "Avery Admin",
    blurb: "Users, permissions, audit",
  },
];
