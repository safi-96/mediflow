"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { DocumentUpload } from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

export function useDocuments(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.documents.list(patientId ?? ""),
    queryFn: () => api.documents.list(patientId!),
    enabled: !!patientId,
    // While the AI is reading a document (or is about to), keep checking so the chip updates by itself.
    refetchInterval: (q) =>
      q.state.data?.some(
        (d) =>
          d.status === "processing" ||
          (d.status === "uploaded" && Date.now() - Date.parse(d.uploadedAt) < 15_000),
      )
        ? 800
        : false,
  });
}
export function useDocument(id: string | undefined) {
  return useQuery({
    queryKey: qk.documents.detail(id ?? ""),
    queryFn: () => api.documents.get(id!),
    enabled: !!id,
  });
}
export const useUploadDocument = () =>
  useApiMutation((input: DocumentUpload) => api.documents.upload(input), [qk.documents.all]);
export const useDeleteDocument = () =>
  useApiMutation((id: string) => api.documents.remove(id), [qk.documents.all]);
/**
 * File contents for the preview. Opening a preview is an audited view, so: one fetch per open
 * (no refetch on focus/invalidation, nothing kept afterwards).
 */
export function useDocumentFile(id: string | null) {
  return useQuery({
    queryKey: ["document-file", id] as const,
    queryFn: () => api.documents.view(id!),
    enabled: !!id,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
/** Download is a one-off action (audited), not cached. */
export const useDownloadDocument = () =>
  useMutation({ mutationFn: (id: string) => api.documents.download(id) });
