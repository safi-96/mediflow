"use client";

import { Eye, FolderOpen } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { useDocuments } from "@/lib/hooks";
import { DocumentList } from "./DocumentList";

/** Staff view of a patient's documents: preview and download only. Every open is audited. */
export function PatientDocumentsPanel({ patientId }: { patientId: string }) {
  const q = useDocuments(patientId);

  if (q.isLoading)
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading documents">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-[4.5rem] rounded-2xl" />
        ))}
      </div>
    );
  if (q.isError)
    return (
      <ErrorState
        error={q.error}
        title="We couldn't load the documents"
        onRetry={() => q.refetch()}
      />
    );
  if (!q.data?.length)
    return (
      <EmptyState
        icon={FolderOpen}
        title="No documents uploaded"
        description="Documents the patient uploads will show up here."
      />
    );
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Eye className="size-3.5" aria-hidden />
        Opening or downloading a document is logged.
      </p>
      <DocumentList documents={q.data} />
    </div>
  );
}
