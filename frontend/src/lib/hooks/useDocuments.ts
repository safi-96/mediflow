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
/** Download is a one-off action (audited), not cached. */
export const useDownloadDocument = () =>
  useMutation({ mutationFn: (id: string) => api.documents.download(id) });
