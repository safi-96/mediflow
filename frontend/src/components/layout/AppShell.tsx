"use client";

import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Aurora } from "@/components/ui-extras";
import { Brand } from "@/components/layout/Brand";
import { DemoBadge } from "@/components/layout/DemoBadge";
import { NotificationsBell } from "@/components/layout/NotificationsBell";
import { RoleBadge } from "@/components/layout/RoleBadge";
import { SidebarFooter } from "@/components/layout/SidebarFooter";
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-7 overflow-hidden border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground md:flex">
        <Aurora className="opacity-70" grid={false} />
        <Brand href={ROLE_HOME[role]} tone="dark" className="relative px-1 pt-1" />
        <div className="relative flex-1 overflow-y-auto">
          <SidebarNav role={role} />
        </div>
        <div className="relative">
          <SidebarFooter />
        </div>
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-72 gap-6 overflow-hidden border-sidebar-border bg-sidebar p-4 text-sidebar-foreground [&_[data-slot=sheet-close]]:text-white [&_[data-slot=sheet-close]]:hover:bg-white/10"
          showCloseButton
        >
          <Aurora className="opacity-70" grid={false} />
          <SheetHeader className="relative p-0">
            <SheetTitle>
              <Brand href={ROLE_HOME[role]} tone="dark" />
            </SheetTitle>
            <SheetDescription className="sr-only">Main navigation</SheetDescription>
          </SheetHeader>
          <div className="relative flex-1 overflow-y-auto">
            <SidebarNav role={role} onNavigate={() => setMobileOpen(false)} />
          </div>
          <div className="relative">
            <SidebarFooter />
          </div>
        </SheetContent>
      </Sheet>

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-white/60 bg-white/55 px-3 shadow-[0_1px_0_oklch(0.3_0.08_262/0.05)] backdrop-blur-xl sm:px-6">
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

        <main id="main-content" className="mx-auto w-full max-w-6xl p-4 sm:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
