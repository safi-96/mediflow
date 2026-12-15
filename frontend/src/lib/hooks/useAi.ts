"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ClinicalNote } from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

/** One document's extraction (the owner patient or a provider). Null until processed. */
export function useExtraction(documentId: string | null) {
  return useQuery({
    queryKey: qk.ai.extraction(documentId ?? ""),
    queryFn: () => api.ai.getExtraction(documentId!),
    enabled: !!documentId,
    refetchOnWindowFocus: false, // a provider read is audited
    staleTime: 60_000,
  });
}

/** Everything the AI read for a patient (providers only). */
export function useExtractions(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.ai.list(patientId ?? ""),
    queryFn: () => api.ai.listExtractions(patientId!),
    enabled: !!patientId,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
}

/** Run (or re-run) the mock AI on a document. Refreshes document status and the AI results. */
export const useProcessDocument = () =>
  useApiMutation(
    (documentId: string) => api.ai.processDocument(documentId),
    [qk.documents.all, qk.ai.all],
  );

export interface StartedNote {
  note: ClinicalNote;
  encounterId: string;
  /** True when a note already existed for this visit and we simply opened it. */
  reused: boolean;
}

/**
 * Provider clicks "Generate note draft": make sure the visit has an encounter, then (unless a note
 * already exists) ask the AI for a draft and save it as an `ai_draft` note.
 */
export const useStartAiNote = () =>
  useApiMutation(
    async (input: { patientId: string; appointmentId?: string }): Promise<StartedNote> => {
      const enc = await api.encounters.ensure(input);
      const existing = await api.notes.listByEncounter(enc.id);
      const latest = existing[existing.length - 1];
      if (latest) return { note: latest, encounterId: enc.id, reused: true };
      const draft = await api.ai.generateNoteDraft(input);
      const note = await api.notes.create({
        encounterId: enc.id,
        patientId: input.patientId,
        status: "ai_draft",
        aiGenerated: true,
        subjective: draft.subjective,
        objective: draft.objective,
        assessment: draft.assessment,
        plan: draft.plan,
        sources: draft.sources,
        missingInformation: draft.missingInformation,
      });
      return { note, encounterId: enc.id, reused: false };
    },
    [qk.notes.all, qk.encounters.all, qk.appointments.all],
  );

/** A blank, hand-written note for an encounter that has none (no AI involved). */
export const useStartBlankNote = () =>
  useApiMutation(
    (v: { encounterId: string; patientId: string }) =>
      api.notes.create({
        encounterId: v.encounterId,
        patientId: v.patientId,
        status: "provider_edited",
        aiGenerated: false,
        subjective: "",
        objective: "",
        assessment: "",
        plan: "",
        sources: [],
        missingInformation: [],
      }),
    [qk.notes.all],
  );
