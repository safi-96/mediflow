import { Construction, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Aurora, IconTile } from "@/components/ui-extras";
import { findNavItem } from "@/lib/nav";

/** Temporary page so every nav link resolves. Replaced by the real screen in a later step. */
export function NavPlaceholder({ href }: { href: string }) {
  const item = findNavItem(href);
  return (
    <>
      <PageHeader title={item?.label ?? "Page"} description={item?.description} />
      <div className="animate-fade-up bg-aurora relative overflow-hidden rounded-3xl px-6 py-16 text-center">
        <Aurora />
        <div className="relative mx-auto flex max-w-md flex-col items-center gap-4">
          <div className="animate-float">
            <IconTile icon={item?.icon ?? Construction} size="lg" tone="indigo" />
          </div>
          <span className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white/90">
            <Sparkles className="size-3.5 text-[oklch(0.85_0.13_195)]" aria-hidden />
            Coming soon
          </span>
          <h2 className="text-2xl font-semibold text-white">This screen is being crafted</h2>
          <p className="text-sm text-white/70">
            It lands in <strong className="text-white">{item?.builtIn ?? "a later step"}</strong>.
            Everything around it already works, so keep exploring.
          </p>
        </div>
      </div>
    </>
  );
}
