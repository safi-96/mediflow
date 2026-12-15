"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ForbiddenView } from "@/components/layout/ForbiddenView";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/types";

export function FullPageSkeleton() {
  return (
    <div className="flex min-h-screen" aria-busy="true" aria-label="Loading">
      <div className="hidden w-64 border-r p-4 md:block">
        <Skeleton className="mb-6 h-8 w-32" />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-6">
        <Skeleton className="mb-6 h-9 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

/**
 * Route guard.
 *  - still reading the session  -> skeleton (never flashes protected content)
 *  - not logged in              -> redirect to /login?next=<current path>
 *  - logged in, wrong role      -> friendly 403 page
 *  - allowed                    -> children
 */
export function RequireRole({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const { user, role, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isLoading, user, router, pathname]);

  if (isLoading || !user) return <FullPageSkeleton />;
  if (!role || !roles.includes(role)) return <ForbiddenView />;
  return <>{children}</>;
}
