"use client";

import { ArrowRight, UserRoundPen } from "lucide-react";
import Link from "next/link";
import { IconTile } from "@/components/ui-extras";
import { buttonVariants } from "@/components/ui/button";
import { useCurrentPatient } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/** Nudges a patient who has not finished the demographics wizard. Renders nothing otherwise. */
export function ProfileCompletionBanner() {
  const { data: patient } = useCurrentPatient();
  if (!patient || patient.demographicsComplete) return null;
  return (
    <div className="gradient-border glass soft-shadow animate-fade-up mb-6 flex flex-wrap items-center gap-4 rounded-2xl px-5 py-4">
      <IconTile icon={UserRoundPen} tone="teal" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Finish setting up your profile</p>
        <p className="text-xs text-muted-foreground">
          It takes about a minute and helps your care team prepare for your visit.
        </p>
      </div>
      <Link href="/portal/demographics" className={cn(buttonVariants({ size: "sm" }))}>
        Continue
        <ArrowRight aria-hidden />
      </Link>
    </div>
  );
}
