"use client";

import { format, parseISO } from "date-fns";
import { ClipboardList, Lock } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppointments, useIntakes } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { IntakeSummary } from "./IntakeSummary";

/** Provider view of a patient's submitted intake forms (drafts are never shown). */
export function PatientIntakePanel({ patientId }: { patientId: string }) {
  const q = useIntakes(patientId);
  const appts = useAppointments({ patientId });
  const [picked, setPicked] = useState<string>();

  if (q.isLoading)
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading intake forms">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
    );
  if (q.isError)
    return (
      <ErrorState
        error={q.error}
        title="We couldn't load the intake forms"
        onRetry={() => q.refetch()}
      />
    );

  const forms = q.data ?? [];
  if (forms.length === 0)
    return (
      <EmptyState
        icon={ClipboardList}
        title="No intake form yet"
        description="The patient hasn't submitted an intake form. It will appear here as soon as they do."
      />
    );

  const label = (f: (typeof forms)[number]) => {
    const a = f.appointmentId ? appts.data?.find((x) => x.id === f.appointmentId) : undefined;
    return a ? `Visit ${format(parseISO(a.start), "MMM d, yyyy")}` : "General intake";
  };
  const selected = forms.find((f) => f.id === picked) ?? forms[0];

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="size-3.5" aria-hidden />
        Submitted by the patient and locked. Viewing is logged.
      </p>
      {forms.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose an intake form">
          {forms.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={f.id === selected.id}
              onClick={() => setPicked(f.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                f.id === selected.id
                  ? "border-transparent bg-[linear-gradient(135deg,var(--brand-from),var(--brand-to))] text-white shadow-sm"
                  : "bg-white/70 text-muted-foreground hover:bg-white hover:text-foreground",
              )}
            >
              {label(f)}
            </button>
          ))}
        </div>
      )}
      <IntakeSummary form={selected} />
    </div>
  );
}
