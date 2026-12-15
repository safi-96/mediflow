import { useId } from "react";
import { cn } from "@/lib/utils";

/** One heartbeat cycle, 200 units wide, drawn as path commands starting at x = `o`. */
const beat = (o: number) =>
  `L${o + 48} 22 L${o + 56} 22 L${o + 62} 6 L${o + 70} 36 L${o + 77} 14 L${o + 82} 22 L${o + 120} 22 L${o + 128} 22 L${o + 134} 8 L${o + 142} 34 L${o + 149} 16 L${o + 154} 22 L${o + 200} 22`;
const PATH = `M0 22 ${beat(0)} ${beat(200)} ${beat(400)}`;

/**
 * Heartbeat line that behaves like a live monitor: a bright trace sweeps slowly left to right and the
 * part it has already passed fades away behind it. The sweep is a moving CSS mask (see `.ecg-sweep`),
 * so it scales to any width. With reduced motion the whole line is simply shown. Decorative.
 */
export function Ecg({ className }: { className?: string }) {
  const id = useId();
  const grad = `ecg-grad-${id.replace(/:/g, "")}`;
  return (
    <svg
      aria-hidden
      viewBox="0 0 600 40"
      fill="none"
      preserveAspectRatio="none"
      className={cn("ecg-sweep h-10 w-full", className)}
    >
      <defs>
        <linearGradient id={grad} x1="0" x2="600" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="oklch(0.8 0.14 195)" />
          <stop offset="1" stopColor="oklch(0.75 0.17 290)" />
        </linearGradient>
      </defs>
      <path
        d={PATH}
        stroke={`url(#${grad})`}
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
