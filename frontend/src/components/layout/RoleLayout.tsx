"use client";

import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { FullPageSkeleton, RequireRole } from "@/components/layout/RequireRole";
import type { Role } from "@/types";

/**
 * Used by each route-group layout: guard first, then the shell.
 * The Suspense boundary is required because the guard reads the URL (`usePathname`), which on a
 * dynamic route like /reception/patients/[id] is only known at request time.
 */
export function RoleLayout({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  return (
    <Suspense fallback={<FullPageSkeleton />}>
      <RequireRole roles={roles}>
        <AppShell>{children}</AppShell>
      </RequireRole>
    </Suspense>
  );
}
