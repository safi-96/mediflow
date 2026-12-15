"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, type PatientQuery } from "@/lib/api";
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
