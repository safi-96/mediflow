"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { navFor } from "@/lib/nav";
import { ROLE_LABELS } from "@/lib/rbac";

const SUBTITLES = {
  patient: "Manage your visits, forms and documents.",
  provider: "Your patients, schedule and notes in one place.",
  receptionist: "Register patients and keep the schedule moving.",
  admin: "Users, permissions and audit history.",
} as const;

/** Placeholder dashboard: greeting plus shortcuts to everything this role can open. */
export function DashboardHome() {
  const { user, role } = useAuth();
  if (!user || !role) return null;
  const links = navFor(role).filter((i) => !i.href.match(/^\/[a-z]+$/));

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.displayName}`}
        description={`${ROLE_LABELS[role]} dashboard. ${SUBTITLES[role]}`}
      />
      <p className="mb-4 text-sm text-muted-foreground">
        Real dashboard widgets arrive in a later step. For now, jump straight in:
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Card className="h-full transition-colors group-hover:bg-muted/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <item.icon className="size-4.5 text-primary" aria-hidden />
                  {item.label}
                  <ArrowRight
                    className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </CardTitle>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
