"use client";

import { useQuery } from "@tanstack/react-query";
import { ClipboardList, ExternalLink, FileText, SearchX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { DocumentPreviewDialog } from "@/components/documents/DocumentPreviewDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { splitAtSnippet } from "@/lib/ai/highlight";
import { useIntakes } from "@/lib/hooks";
import { intakeText } from "@/lib/intake/text";
import type { PatientDocument, SourceRef } from "@/types";
import { sourceLabel } from "./SourceChip";

/** Loads the text a citation points at: a document's extracted text, or the intake form as text. */
function useSourceText(patientId: string, source: SourceRef | null) {
  const isDoc = source?.kind === "document";
  // Opening a source document is an audited view, so: one fetch per open.
  const doc = useQuery({
    queryKey: ["source-doc", source?.documentId],
    queryFn: () => api.documents.get(source!.documentId),
    enabled: !!source && isDoc,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const forms = useIntakes(source?.kind === "intake" ? patientId : undefined);
  if (!source) return { loading: false as const };
  if (isDoc)
    return {
      loading: doc.isLoading,
      error: doc.error,
      retry: () => doc.refetch(),
      document: doc.data as PatientDocument | undefined,
      title: doc.data?.fileName ?? "Document",
      text: doc.data?.extractedText ?? "",
    };
  const form = forms.data?.find((f) => f.id === source.documentId);
  return {
    loading: forms.isLoading,
    error: forms.error,
    retry: () => forms.refetch(),
    document: undefined,
    title: "Intake form (submitted by the patient)",
    text: form ? intakeText(form.data) : "",
  };
}

/** Shows the source text with the cited snippet highlighted and scrolled into view. */
export function SourceViewerDialog({
  patientId,
  source,
  onClose,
}: {
  patientId: string;
  source: SourceRef | null;
  onClose: () => void;
}) {
  const [showOriginal, setShowOriginal] = useState<PatientDocument | null>(null);
  const t = useSourceText(patientId, source);
  const text = "text" in t ? t.text : "";
  const hit = useMemo(
    () => (source && text ? splitAtSnippet(text, source.snippet) : null),
    [source, text],
  );
  const markRef = useRef<HTMLElement>(null);
  useEffect(() => {
    markRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [hit]);
  const Icon = source?.kind === "intake" ? ClipboardList : FileText;

  return (
    <>
      <Dialog open={!!source && !showOriginal} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
          {source && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="flex items-center gap-2">
                  <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{"title" in t ? t.title : "Source"}</span>
                </DialogTitle>
                <DialogDescription>
                  Source: {sourceLabel(source)}. The highlighted text is what the AI used.
                </DialogDescription>
              </DialogHeader>
              <div className="min-h-0 overflow-auto rounded-xl border bg-white/70">
                {t.loading ? (
                  <Skeleton className="h-64 w-full rounded-none" aria-label="Loading source" />
                ) : "error" in t && t.error ? (
                  <ErrorState
                    error={t.error}
                    title="We couldn't open this source"
                    onRetry={t.retry}
                  />
                ) : "text" in t && !t.text ? (
                  <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
                    <SearchX className="size-8" aria-hidden />
                    No readable text is stored for this source.
                  </div>
                ) : "text" in t ? (
                  <>
                    {!hit && (
                      <p className="border-b bg-amber-50 px-4 py-2 text-xs text-amber-900">
                        The exact line couldn&apos;t be located, so the whole text is shown.
                      </p>
                    )}
                    <pre
                      data-testid="source-text"
                      className="p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap"
                    >
                      {hit ? (
                        <>
                          {hit.before}
                          <mark
                            ref={markRef}
                            data-testid="source-highlight"
                            className="rounded bg-amber-200 px-0.5 text-amber-950 ring-2 ring-amber-300"
                          >
                            {hit.match}
                          </mark>
                          {hit.after}
                        </>
                      ) : (
                        t.text
                      )}
                    </pre>
                  </>
                ) : null}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {"document" in t && t.document && (
                  <Button variant="outline" onClick={() => setShowOriginal(t.document!)}>
                    <ExternalLink aria-hidden />
                    Open original file
                  </Button>
                )}
                <Button onClick={onClose}>Close</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      <DocumentPreviewDialog
        document={showOriginal}
        onClose={() => {
          setShowOriginal(null);
          onClose();
        }}
      />
    </>
  );
}
