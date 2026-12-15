import { HeartPulse } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Logo mark: a glowing gradient tile. `tone="dark"` is for use on dark/midnight backgrounds. */
export function Brand({
  href = "/",
  className,
  tone = "light",
}: {
  href?: string;
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group/brand inline-flex items-center gap-2.5 rounded-xl font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className="relative flex size-9 items-center justify-center rounded-xl bg-brand text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.35),0_8px_22px_-6px_oklch(0.6_0.16_230/0.8)] transition-transform duration-300 group-hover/brand:rotate-[-6deg] group-hover/brand:scale-105">
        <HeartPulse className="size-5" aria-hidden />
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-[oklch(0.85_0.15_190)] ring-2 ring-[oklch(0.5_0.12_230)]"
        />
      </span>
      <span
        className={cn("font-heading text-lg", tone === "dark" ? "text-white" : "text-foreground")}
      >
        Medi<span className={tone === "dark" ? "gradient-text" : "gradient-text-dark"}>Flow</span>
      </span>
    </Link>
  );
}
