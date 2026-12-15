import type { ReactNode } from "react";
import { Brand } from "@/components/layout/Brand";
import { DemoBadge } from "@/components/layout/DemoBadge";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-gradient-to-b from-accent/60 to-background px-4 py-8">
      <Brand />
      <main id="main-content" className="flex w-full flex-1 items-center justify-center py-8">
        {children}
      </main>
      <DemoBadge />
    </div>
  );
}
