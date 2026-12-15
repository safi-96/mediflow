"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeNavHref, navFor } from "@/lib/nav";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

/** Navigation for the midnight sidebar: glowing active pill, icons that react to hover. */
export function SidebarNav({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = navFor(role);
  const active = activeNavHref(items, pathname);

  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-1">
      <p className="mb-1 px-3 text-[0.68rem] font-semibold tracking-[0.16em] text-sidebar-foreground/50 uppercase">
        Workspace
      </p>
      {items.map((item) => {
        const isActive = item.href === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "group/nav relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 outline-none transition-all duration-200 hover:bg-white/6 hover:text-white focus-visible:ring-3 focus-visible:ring-sidebar-ring/60",
              isActive &&
                "bg-gradient-to-r from-white/16 to-white/4 text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.12)] hover:from-white/16",
            )}
          >
            {isActive && (
              <span
                aria-hidden
                className="absolute top-2 bottom-2 -left-1 w-1 rounded-full bg-gradient-to-b from-[oklch(0.85_0.14_190)] to-[oklch(0.7_0.17_290)] shadow-[0_0_14px_oklch(0.8_0.15_195)]"
              />
            )}
            <item.icon
              className={cn(
                "size-[1.15rem] shrink-0 transition-all duration-200 group-hover/nav:scale-110",
                isActive
                  ? "text-[oklch(0.85_0.13_195)]"
                  : "group-hover/nav:text-[oklch(0.85_0.13_195)]",
              )}
              aria-hidden
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
