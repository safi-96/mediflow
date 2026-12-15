import { cn } from "@/lib/utils";

/** Decorative drifting light + faint grid for dark hero areas. Purely visual (aria-hidden). */
export function Aurora({ className, grid = true }: { className?: string; grid?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="animate-drift absolute -top-32 -left-24 size-[28rem] rounded-full bg-[oklch(0.7_0.14_192/0.35)] blur-[90px]" />
      <div
        className="animate-drift absolute -right-24 top-10 size-[26rem] rounded-full bg-[oklch(0.55_0.2_275/0.4)] blur-[100px]"
        style={{ animationDelay: "-6s" }}
      />
      <div
        className="animate-drift absolute right-1/3 -bottom-40 size-[24rem] rounded-full bg-[oklch(0.6_0.2_305/0.28)] blur-[100px]"
        style={{ animationDelay: "-11s" }}
      />
      {grid && <div className="bg-grid absolute inset-0" />}
    </div>
  );
}
