"use client";

import { Pencil, UserRoundX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentPatient, useUpdatePatient } from "@/lib/hooks";
import { formValuesToPatch } from "@/lib/patients/demographics";
import { PATIENT_STATUS_HELP } from "@/lib/patients/format";
import { PatientDemographicsForm } from "./PatientDemographicsForm";
import { PatientDetailsView } from "./PatientDetailsView";
import { PatientHero } from "./PatientHero";
import { ProfileCompletionBanner } from "./ProfileCompletionBanner";

/** `/portal/profile`: the patient's own details, with edit. */
export function ProfileScreen() {
  const { data: patient, isLoading, isError, error, refetch, isFetching } = useCurrentPatient();
  const update = useUpdatePatient();
  const [editing, setEditing] = useState(false);

  if (isLoading) return <ProfileSkeleton />;

  if (isError || !patient) {
    return (
      <>
        <PageHeader title="My profile" />
        <Card>
          <CardContent>
            {isError ? (
              <ErrorState
                error={error}
                title="We couldn't load your profile"
                onRetry={() => refetch()}
                retrying={isFetching}
              />
            ) : (
              <EmptyState
                icon={UserRoundX}
                title="No patient profile found"
                description="This account isn't linked to a patient record. Please contact the front desk."
              />
            )}
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="My profile"
        description="Keep your details current so your care team can reach you."
      />
      <PatientHero
        patient={patient}
        headingLevel="h2"
        subtitle={PATIENT_STATUS_HELP[patient.status]}
        actions={
          !editing && (
            <Button
              variant="secondary"
              onClick={() => setEditing(true)}
              className="bg-white text-slate-900 shadow-lg hover:bg-white/90"
            >
              <Pencil aria-hidden />
              Edit profile
            </Button>
          )
        }
      />
      <ProfileCompletionBanner />

      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>Edit your details</CardTitle>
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
                toast.success("Your profile was updated");
                setEditing(false);
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <PatientDetailsView patient={patient} />
      )}
    </>
  );
}

function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your profile">
      <Skeleton className="mb-2 h-8 w-48" />
      <Skeleton className="mb-6 h-4 w-72" />
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
