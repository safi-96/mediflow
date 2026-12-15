"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/rbac";
import { cn } from "@/lib/utils";

/** Landing-page header actions: Login/Register, or a dashboard link when already signed in. */
export function HeaderAuthButtons() {
  const { role, isLoading } = useAuth();
  if (isLoading) return <div className="h-8 w-40" aria-hidden />;
  if (role) {
    return (
      <Link href={ROLE_HOME[role]} className={cn(buttonVariants())}>
        Go to dashboard
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className={cn(
          buttonVariants({ variant: "ghost" }),
          "text-white hover:bg-white/10 hover:text-white",
        )}
      >
        Log in
      </Link>
      <Link href="/register" className={cn(buttonVariants())}>
        Register
      </Link>
    </div>
  );
}
