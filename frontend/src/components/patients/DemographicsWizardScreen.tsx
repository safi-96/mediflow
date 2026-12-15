"use client";

import { UserRoundX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentPatient, useUpdatePatient } from "@/lib/hooks";
import { formValuesToPatch } from "@/lib/patients/demographics";
import { PatientDemographicsForm } from "./PatientDemographicsForm";

/** `/portal/demographics`: the first-run wizard a new patient lands on after signing up. */
export function DemographicsWizardScreen() {
  const router = useRouter();
  const {
    data: patient,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    patientId,
  } = useCurrentPatient();
  const update = useUpdatePatient();

  // Already finished (or just finished): the wizard has nothing left to do.
  const complete = !!patient?.demographicsComplete;
  useEffect(() => {
    if (complete) router.replace("/portal/profile");
  }, [complete, router]);

  return (
    <>
      <PageHeader
        eyebrow="Welcome to MediFlow"
        title="Complete your profile"
        description="A few details help your care team get ready for you. Use made-up information: this is a demo."
      />
      <Card className="gradient-border mx-auto max-w-2xl">
        <CardContent>
          {isLoading || complete ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading your profile">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-1/2" />
            </div>
          ) : isError ? (
            <ErrorState
              error={error}
              title="We couldn't load your profile"
              onRetry={() => refetch()}
              retrying={isFetching}
            />
          ) : !patient || !patientId ? (
            <EmptyState
              icon={UserRoundX}
              title="No patient profile found"
              description="This account isn't linked to a patient record. Please contact the front desk."
            />
          ) : (
            <PatientDemographicsForm
              // A fresh wizard (and fresh step) for every patient; same patient resumes where they left off.
              key={patient.id}
              variant="wizard"
              patient={patient}
              onSaveStep={(patch) => update.mutateAsync({ id: patient.id, patch })}
              onSubmit={async (values) => {
                await update.mutateAsync({
                  id: patient.id,
                  patch: { ...formValuesToPatch(values, patient), demographicsComplete: true },
                });
                toast.success("Profile saved. You're all set!");
              }}
              finishLabel="Save and finish"
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}
