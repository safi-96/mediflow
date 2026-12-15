"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useIntakes } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { IntakeStatusChip } from "./IntakeStatusChip";

/** Footer of a patient appointment card: intake status for that visit and a link to fill it in. */
export function IntakeLink({
  patientId,
  appointmentId,
}: {
  patientId: string | undefined;
  appointmentId: string;
}) {
  const q = useIntakes(patientId);
  if (q.isLoading || q.isError) return null;
  const form = q.data?.find((f) => f.appointmentId === appointmentId);
  const label =
    form?.status === "submitted"
      ? "View intake"
      : form
        ? "Continue intake"
        : "Fill out intake form";
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <IntakeStatusChip status={form?.status} />
      <Link
        href={`/portal/intake?appointmentId=${appointmentId}`}
        className={cn(
          buttonVariants({
            variant: form?.status === "submitted" ? "ghost" : "outline",
            size: "sm",
          }),
        )}
      >
        {label}
        <ArrowRight aria-hidden />
      </Link>
    </div>
  );
}
