"use client";

import { Check, Search, SearchX } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PatientStatusBadge } from "@/components/patients/PatientStatusBadge";
import { GradientAvatar } from "@/components/ui-extras";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue, usePatients } from "@/lib/hooks";
import {
  ageFromBirthDate,
  formatBirthDate,
  patientFullName,
  patientInitials,
  patientMrn,
  patientPhone,
} from "@/lib/patients/format";
import { cn } from "@/lib/utils";

/** Front-desk patient search (name, DOB, phone, MRN). Only active patients can be booked. */
export function PatientPicker({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (patientId: string) => void;
}) {
  const [input, setInput] = useState("");
  const search = useDebouncedValue(input.trim(), 250);
  const { data, isLoading, isError, error, refetch } = usePatients({
    search: search || undefined,
    status: "active",
    pageSize: 6,
  });

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Search by name, date of birth, phone or MRN"
          aria-label="Search patients"
          className="pl-10"
          autoFocus
        />
      </div>

      {isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matching patients"
          description="Check the spelling, or register the patient first from the Patients page."
          className="py-8"
        />
      ) : (
        <ul className="space-y-2" aria-label="Matching patients">
          {data.items.map((p) => {
            const selected = p.id === value;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange(p.id)}
                  className={cn(
                    "lift flex w-full items-center gap-3 rounded-2xl border bg-white/75 p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    selected && "border-primary bg-primary/5 ring-2 ring-primary/30",
                  )}
                >
                  <GradientAvatar name={patientFullName(p)} initials={patientInitials(p)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{patientFullName(p)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {patientMrn(p)} · {formatBirthDate(p.birthDate)}
                      {p.birthDate && ` (${ageFromBirthDate(p.birthDate)})`} · {patientPhone(p)}
                    </span>
                  </span>
                  {selected ? (
                    <span className="flex size-6 items-center justify-center rounded-full bg-brand text-white">
                      <Check className="size-4" aria-hidden />
                      <span className="sr-only">Selected</span>
                    </span>
                  ) : (
                    <PatientStatusBadge status={p.status} className="hidden sm:inline-flex" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {data && data.total > data.items.length && (
        <p className="text-center text-xs text-muted-foreground">
          Showing {data.items.length} of {data.total}. Type to narrow the list.
        </p>
      )}
    </div>
  );
}
