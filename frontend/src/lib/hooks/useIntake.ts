"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { IntakeSave } from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

/** One form for one patient and (optionally) one visit. Null until a draft exists. */
export function useIntake(patientId: string | undefined, appointmentId?: string) {
  return useQuery({
    queryKey: qk.intake.form(patientId ?? "", appointmentId),
    queryFn: () => api.intake.get({ patientId: patientId!, appointmentId }),
    enabled: !!patientId,
    // Reading as staff is an audited access, so don't re-read just because the tab got focus.
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
}

export function useIntakes(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.intake.list(patientId ?? ""),
    queryFn: () => api.intake.list(patientId!),
    enabled: !!patientId,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
}

/** Final submit. Invalidates intake queries so every screen shows the locked form. */
export const useSubmitIntake = () =>
  useApiMutation((input: IntakeSave) => api.intake.submit(input), [qk.intake.all]);
