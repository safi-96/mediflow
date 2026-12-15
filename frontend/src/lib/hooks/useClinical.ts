"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { NoteContentPatch } from "@/lib/api";
import type {
  AllergyCreate,
  ClinicalNoteCreate,
  DiagnosisCreate,
  EncounterCreate,
  EncounterStatus,
  MedicationCreate,
  VitalCreate,
} from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

// ------------------------------------------------------------ encounters
export function useEncounters(filter?: {
  patientId?: string;
  providerId?: string;
  status?: EncounterStatus;
}) {
  return useQuery({
    queryKey: qk.encounters.list(filter),
    queryFn: () => api.encounters.list(filter),
  });
}
export function useEncounter(id: string | undefined) {
  return useQuery({
    queryKey: qk.encounters.detail(id ?? ""),
    queryFn: () => api.encounters.get(id!),
    enabled: !!id,
  });
}
export const useCreateEncounter = () =>
  useApiMutation(
    (input: EncounterCreate) => api.encounters.create(input),
    [qk.encounters.all, qk.appointments.all],
  );
export const useFinishEncounter = () =>
  useApiMutation(
    (id: string) => api.encounters.finish(id),
    [qk.encounters.all, qk.appointments.all],
  );

// ------------------------------------------------------------ notes
export function useNotesByEncounter(encounterId: string | undefined) {
  return useQuery({
    queryKey: qk.notes.byEncounter(encounterId ?? ""),
    queryFn: () => api.notes.listByEncounter(encounterId!),
    enabled: !!encounterId,
  });
}
export function useNotesByPatient(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.notes.byPatient(patientId ?? ""),
    queryFn: () => api.notes.listByPatient(patientId!),
    enabled: !!patientId,
  });
}
export function useNote(id: string | undefined) {
  return useQuery({
    queryKey: qk.notes.detail(id ?? ""),
    queryFn: () => api.notes.get(id!),
    enabled: !!id,
    refetchOnWindowFocus: false, // opening a note is an audited read
  });
}
export const useCreateNote = () =>
  useApiMutation((input: ClinicalNoteCreate) => api.notes.create(input), [qk.notes.all]);
export const useUpdateNote = () =>
  useApiMutation(
    (v: { id: string; patch: NoteContentPatch }) => api.notes.update(v.id, v.patch),
    [qk.notes.all],
  );
export const useApproveNote = () =>
  useApiMutation((id: string) => api.notes.approve(id), [qk.notes.all]);
export const useMarkNoteEdited = () =>
  useApiMutation((id: string) => api.notes.markEdited(id), [qk.notes.all]);
export const useAmendNote = () =>
  useApiMutation((id: string) => api.notes.amend(id), [qk.notes.all]);

// ------------------------------------------------------------ diagnoses / medications / allergies / vitals
export function useDiagnoses(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.clinical.list("diagnoses", patientId ?? ""),
    queryFn: () => api.clinical.diagnoses.list(patientId!),
    enabled: !!patientId,
  });
}
export function useMedications(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.clinical.list("medications", patientId ?? ""),
    queryFn: () => api.clinical.medications.list(patientId!),
    enabled: !!patientId,
  });
}
export function useAllergies(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.clinical.list("allergies", patientId ?? ""),
    queryFn: () => api.clinical.allergies.list(patientId!),
    enabled: !!patientId,
  });
}
export function useVitals(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.clinical.list("vitals", patientId ?? ""),
    queryFn: () => api.clinical.vitals.list(patientId!),
    enabled: !!patientId,
  });
}

export const useCreateDiagnosis = () =>
  useApiMutation((i: DiagnosisCreate) => api.clinical.diagnoses.create(i), [qk.clinical.all]);
export const useSetDiagnosisStatus = () =>
  useApiMutation(
    (v: { id: string; status: "active" | "inactive" }) =>
      api.clinical.diagnoses.setStatus(v.id, v.status),
    [qk.clinical.all],
  );
export const useCreateMedication = () =>
  useApiMutation((i: MedicationCreate) => api.clinical.medications.create(i), [qk.clinical.all]);
export const useSetMedicationStatus = () =>
  useApiMutation(
    (v: { id: string; status: "active" | "stopped" }) =>
      api.clinical.medications.setStatus(v.id, v.status),
    [qk.clinical.all],
  );
export const useCreateAllergy = () =>
  useApiMutation((i: AllergyCreate) => api.clinical.allergies.create(i), [qk.clinical.all]);
export const useSetAllergyStatus = () =>
  useApiMutation(
    (v: { id: string; status: "active" | "inactive" }) =>
      api.clinical.allergies.setStatus(v.id, v.status),
    [qk.clinical.all],
  );
export const useCreateVital = () =>
  useApiMutation((i: VitalCreate) => api.clinical.vitals.create(i), [qk.clinical.all]);
