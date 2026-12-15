import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  teal: "from-teal-400 to-cyan-600",
  indigo: "from-sky-400 to-indigo-600",
  violet: "from-indigo-400 to-violet-600",
  emerald: "from-emerald-400 to-teal-600",
  amber: "from-amber-400 to-orange-500",
  rose: "from-rose-400 to-fuchsia-600",
} as const;
export type IconTone = keyof typeof TONES;
export const ICON_TONES = Object.keys(TONES) as IconTone[];

/** Glossy gradient square that holds an icon. */
export function IconTile({
  icon: Icon,
  tone = "teal",
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone?: IconTone;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = { sm: "size-9 rounded-xl", md: "size-11 rounded-xl", lg: "size-14 rounded-2xl" };
  const icons = { sm: "size-4.5", md: "size-5", lg: "size-7" };
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-gradient-to-br text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.35),0_8px_18px_-8px_oklch(0.4_0.14_240/0.7)] transition-transform duration-300 group-hover/tile:scale-110 group-hover/tile:-rotate-3",
        TONES[tone],
        sizes[size],
        className,
      )}
    >
      <Icon className={icons[size]} />
    </span>
  );
}
