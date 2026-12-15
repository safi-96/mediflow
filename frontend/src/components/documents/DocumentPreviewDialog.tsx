"use client";

import { Download, FileQuestion } from "lucide-react";
import { useEffect, useMemo } from "react";
import { toast } from "sonner";
import { ErrorState, errorMessage } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useDocumentFile, useDownloadDocument } from "@/lib/hooks";
import {
  DOC_TYPE_LABELS,
  dataUrlToBlob,
  fileKind,
  formatBytes,
  saveDataUrl,
} from "@/lib/documents/files";
import type { PatientDocument } from "@/types";

/** Opens the file in-page. Each open is one audited `document.viewed`. */
export function DocumentPreviewDialog({
  document: doc,
  onClose,
}: {
  document: PatientDocument | null;
  onClose: () => void;
}) {
  const file = useDocumentFile(doc?.id ?? null);
  const download = useDownloadDocument();

  async function save() {
    if (!doc) return;
    try {
      const f = await download.mutateAsync(doc.id);
      saveDataUrl(f.fileName, f.dataUrl);
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't download that file."));
    }
  }

  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)] sm:max-w-3xl">
        {doc && (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle className="truncate">{doc.fileName}</DialogTitle>
              <DialogDescription>
                {DOC_TYPE_LABELS[doc.type]} · {formatBytes(doc.sizeBytes)}
              </DialogDescription>
            </DialogHeader>
            <div className="min-h-0 overflow-hidden rounded-xl border bg-white/60">
              {file.isLoading ? (
                <Skeleton className="h-[60dvh] w-full rounded-none" aria-label="Loading preview" />
              ) : file.isError || !file.data ? (
                <ErrorState
                  error={file.error}
                  title="We couldn't open this file"
                  onRetry={() => file.refetch()}
                  className="h-[60dvh] justify-center"
                />
              ) : (
                <Preview
                  mimeType={file.data.mimeType}
                  dataUrl={file.data.dataUrl}
                  name={doc.fileName}
                  onDownload={save}
                />
              )}
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={save} disabled={download.isPending}>
                <Download aria-hidden />
                {download.isPending ? "Preparing…" : "Download"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Preview({
  mimeType,
  dataUrl,
  name,
  onDownload,
}: {
  mimeType: string;
  dataUrl: string;
  name: string;
  onDownload: () => void;
}) {
  const kind = fileKind(mimeType);
  const blobUrl = useMemo(
    () => (kind === "pdf" ? URL.createObjectURL(dataUrlToBlob(dataUrl)) : null),
    [kind, dataUrl],
  );
  useEffect(() => () => void (blobUrl && URL.revokeObjectURL(blobUrl)), [blobUrl]);
  const text = useMemo(
    () => (kind === "text" ? new TextDecoder().decode(dataUrlToBytes(dataUrl)) : ""),
    [kind, dataUrl],
  );

  if (kind === "pdf" && blobUrl)
    return <iframe src={blobUrl} title={`Preview of ${name}`} className="h-[60dvh] w-full" />;
  if (kind === "image")
    return (
      <div className="flex h-[60dvh] items-center justify-center overflow-auto bg-[repeating-conic-gradient(oklch(0.96_0_0)_0%_25%,white_0%_50%)] bg-[length:20px_20px] p-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, not a remote image */}
        <img
          src={dataUrl}
          alt={`Preview of ${name}`}
          className="max-h-full max-w-full rounded-md shadow"
        />
      </div>
    );
  if (kind === "text")
    return (
      <pre className="h-[60dvh] overflow-auto p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {text}
      </pre>
    );
  return (
    <div className="flex h-[40dvh] flex-col items-center justify-center gap-3 p-6 text-center">
      <FileQuestion className="size-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground">No preview for this file type.</p>
      <Button variant="outline" onClick={onDownload}>
        <Download aria-hidden />
        Download instead
      </Button>
    </div>
  );
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const bin = atob(dataUrl.split(",")[1] ?? "");
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
