"use client";

import { ArrowLeft, CalendarPlus, ChevronDown, Pencil, UserRoundX } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePatient, useUpdatePatient } from "@/lib/hooks";
import { formValuesToPatch } from "@/lib/patients/demographics";
import { PATIENT_STATUS_HELP, PATIENT_STATUS_LABELS } from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import { PatientStatusSchema, type PatientStatus } from "@/types";
import { ChangeStatusDialog } from "./ChangeStatusDialog";
import { PatientDemographicsForm } from "./PatientDemographicsForm";
import { PatientDetailsView } from "./PatientDetailsView";
import { PatientHero } from "./PatientHero";

/** `/reception/patients/[id]`: one patient, with edit demographics and status change. */
export function PatientDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data: patient, isLoading, isError, error, refetch, isFetching } = usePatient(id);
  const update = useUpdatePatient();
  const [editing, setEditing] = useState(false);
  const [targetStatus, setTargetStatus] = useState<PatientStatus | null>(null);

  const back = (
    <Link
      href="/reception/patients"
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 mb-3")}
    >
      <ArrowLeft aria-hidden />
      All patients
    </Link>
  );

  if (isLoading) {
    return (
      <div aria-busy="true" aria-label="Loading patient">
        {back}
        <Skeleton className="mb-2 h-8 w-64" />
        <Skeleton className="mb-6 h-4 w-40" />
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !patient) {
    const notFound = isApiError(error) && error.code === "not_found";
    return (
      <>
        {back}
        <Card>
          <CardContent>
            {notFound ? (
              <EmptyState
                icon={UserRoundX}
                title="Patient not found"
                description="This record doesn't exist or the link is out of date."
              />
            ) : (
              <ErrorState
                error={error}
                title="We couldn't load this patient"
                onRetry={() => refetch()}
                retrying={isFetching}
              />
            )}
          </CardContent>
        </Card>
      </>
    );
  }

  const otherStatuses = PatientStatusSchema.options.filter((s) => s !== patient.status);

  return (
    <>
      {back}
      <PatientHero
        patient={patient}
        subtitle={PATIENT_STATUS_HELP[patient.status]}
        actions={
          <>
            {can("patient.change_status") && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "border-white/25 bg-white/10 text-white hover:border-white/40 hover:bg-white/20 hover:text-white",
                  )}
                >
                  Change status
                  <ChevronDown aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Set status to</DropdownMenuLabel>
                  </DropdownMenuGroup>
                  {otherStatuses.map((s) => (
                    <DropdownMenuItem key={s} onClick={() => setTargetStatus(s)}>
                      {PATIENT_STATUS_LABELS[s]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {can("appointment.schedule_for_patient") && patient.status === "active" && (
              <Link
                href={`/reception/appointments/new?patientId=${patient.id}`}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "border-white/25 bg-white/10 text-white hover:border-white/40 hover:bg-white/20 hover:text-white",
                )}
              >
                <CalendarPlus aria-hidden />
                Schedule appointment
              </Link>
            )}
            {can("patient.edit_demographics") && !editing && (
              <Button
                variant="secondary"
                onClick={() => setEditing(true)}
                className="bg-white text-slate-900 shadow-lg hover:bg-white/90"
              >
                <Pencil aria-hidden />
                Edit demographics
              </Button>
            )}
          </>
        }
      />

      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>Edit demographics</CardTitle>
          </CardHeader>
          <CardContent>
            <PatientDemographicsForm
              key={patient.updatedAt}
              variant="full"
              patient={patient}
              submitLabel="Save changes"
              onCancel={() => setEditing(false)}
              onSubmit={async (values) => {
                await update.mutateAsync({
                  id: patient.id,
                  patch: { ...formValuesToPatch(values, patient), demographicsComplete: true },
                });
                toast.success("Demographics updated");
                setEditing(false);
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <PatientDetailsView patient={patient} />
      )}

      <ChangeStatusDialog
        patient={patient}
        target={targetStatus}
        onClose={() => setTargetStatus(null)}
      />
    </>
  );
}
