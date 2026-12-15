"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api, type PatientQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { PatientCreate, PatientStatus, PatientUpdate } from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

export function usePatients(query?: PatientQuery) {
  return useQuery({
    queryKey: qk.patients.list(query),
    queryFn: () => api.patients.list(query),
    placeholderData: keepPreviousData,
  });
}

export function usePatient(id: string | undefined) {
  return useQuery({
    queryKey: qk.patients.detail(id ?? ""),
    queryFn: () => api.patients.get(id!),
    enabled: !!id,
  });
}

/** Headline counts for dashboards (needs permission to search patients). */
export function usePatientStats(enabled = true) {
  return useQuery({
    queryKey: [...qk.patients.all, "stats"] as const,
    enabled,
    queryFn: async () => {
      const count = (status?: PatientStatus) =>
        api.patients.list({ status, pageSize: 1 }).then((r) => r.total);
      const [total, active, inactive, archived] = await Promise.all([
        count(),
        count("active"),
        count("inactive"),
        count("archived"),
      ]);
      return { total, active, inactive, archived };
    },
  });
}

/** The patient record of the signed-in patient (undefined for staff accounts). */
export function useCurrentPatient() {
  const { user } = useAuth();
  const patientId = user?.role === "patient" ? user.patientId : undefined;
  return { patientId, ...usePatient(patientId) };
}

export const useCreatePatient = () =>
  useApiMutation((input: PatientCreate) => api.patients.create(input), [qk.patients.all]);

export const useUpdatePatient = () =>
  useApiMutation(
    (v: { id: string; patch: PatientUpdate }) => api.patients.update(v.id, v.patch),
    [qk.patients.all],
  );

export const useSetPatientStatus = () =>
  useApiMutation(
    (v: { id: string; status: PatientStatus }) => api.patients.setStatus(v.id, v.status),
    [qk.patients.all],
  );

/** id -> patient map for staff screens that need names next to ids (first 200 patients). */
export function usePatientDirectory(enabled = true) {
  const q = usePatients({ pageSize: 200 });
  const map = useMemo(() => new Map((q.data?.items ?? []).map((p) => [p.id, p])), [q.data]);
  return { ...q, enabled, patientById: map };
}
