"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/layout/Brand";
import { DemoBadge } from "@/components/layout/DemoBadge";
import { RoleBadge } from "@/components/layout/RoleBadge";
import { buttonVariants, Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/rbac";
import { cn } from "@/lib/utils";

/** Friendly 403 shown when a logged-in user opens an area their role may not use. */
export function ForbiddenView() {
  const { user, role, logout } = useAuth();
  const router = useRouter();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-6 text-center">
      <Brand />
      <div className="flex max-w-md flex-col items-center gap-4">
        <span className="flex size-14 items-center justify-center rounded-full bg-amber-100 text-amber-900">
          <ShieldAlert className="size-7" aria-hidden />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">
          You don&apos;t have access to this page
        </h1>
        <p className="text-muted-foreground">
          This area is for a different type of account.
          {user && role && (
            <>
              {" "}
              You&apos;re signed in as{" "}
              <strong className="text-foreground">{user.displayName}</strong>{" "}
              <RoleBadge role={role} className="align-middle" />.
            </>
          )}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {role && (
            <Link href={ROLE_HOME[role]} className={cn(buttonVariants())}>
              Go to my dashboard
            </Link>
          )}
          <Button
            variant="outline"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
          >
            Sign in as someone else
          </Button>
        </div>
      </div>
      <DemoBadge />
    </main>
  );
}
