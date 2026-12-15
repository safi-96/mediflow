"use client";

import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Brand } from "@/components/layout/Brand";
import { DemoBadge } from "@/components/layout/DemoBadge";
import { NotificationsBell } from "@/components/layout/NotificationsBell";
import { RoleBadge } from "@/components/layout/RoleBadge";
import { SidebarNav } from "@/components/layout/SidebarNav";
import { UserMenu } from "@/components/layout/UserMenu";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/rbac";

/**
 * Responsive shell: fixed sidebar on desktop, slide-over sheet on mobile.
 * Always shows the "Demo – synthetic data only" badge and the role badge.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { role } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!role) return null;

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 border-r bg-sidebar p-4 md:flex">
        <Brand href={ROLE_HOME[role]} className="px-1" />
        <SidebarNav role={role} />
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 gap-6 p-4" showCloseButton>
          <SheetHeader className="p-0">
            <SheetTitle>
              <Brand href={ROLE_HOME[role]} />
            </SheetTitle>
            <SheetDescription className="sr-only">Main navigation</SheetDescription>
          </SheetHeader>
          <SidebarNav role={role} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu aria-hidden />
          </Button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <DemoBadge className="max-w-full truncate" />
          </div>
          <RoleBadge role={role} className="hidden sm:inline-flex" />
          <NotificationsBell />
          <UserMenu />
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
