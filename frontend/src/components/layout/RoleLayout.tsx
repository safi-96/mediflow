"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RequireRole } from "@/components/layout/RequireRole";
import type { Role } from "@/types";

/** Used by each route-group layout: guard first, then the shell. */
export function RoleLayout({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  return (
    <RequireRole roles={roles}>
      <AppShell>{children}</AppShell>
    </RequireRole>
  );
}
