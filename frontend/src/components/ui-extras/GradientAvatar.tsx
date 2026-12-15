import { cn } from "@/lib/utils";

const PALETTES = [
  "from-teal-400 to-cyan-600",
  "from-sky-400 to-indigo-600",
  "from-indigo-400 to-violet-600",
  "from-emerald-400 to-teal-600",
  "from-cyan-400 to-blue-600",
  "from-violet-400 to-fuchsia-600",
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Initials on a gradient chosen from the name, so each person gets a stable colour. */
export function GradientAvatar({
  name,
  initials,
  size = "md",
  className,
}: {
  name: string;
  initials: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = {
    sm: "size-8 text-xs",
    md: "size-10 text-sm",
    lg: "size-14 text-lg",
    xl: "size-20 text-2xl",
  } as const;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.35),0_6px_16px_-6px_oklch(0.4_0.12_230/0.6)]",
        PALETTES[hash(name) % PALETTES.length],
        sizes[size],
        className,
      )}
    >
      {initials}
    </span>
  );
}
