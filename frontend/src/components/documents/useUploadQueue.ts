"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/common/ErrorState";
import {
  fileProblem,
  guessDocumentType,
  mimeOf,
  readAsDataUrl,
  readTextContent,
} from "@/lib/documents/files";
import { fetchSampleFile, type SampleDocument } from "@/lib/documents/samples";
import { useProcessDocument, useUploadDocument } from "@/lib/hooks";
import type { DocumentType } from "@/types";

export type QueueState = "staged" | "uploading" | "done" | "error" | "rejected";

export interface QueueItem {
  key: string;
  file: File;
  type: DocumentType;
  state: QueueState;
  /** 0..100 */
  progress: number;
  error?: string;
  /** Plain text handed to the mock AI (set for samples; read from the file for TXT). */
  extractedText?: string;
}

let counter = 0;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Staged files -> upload with progress. Reading the file is real (FileReader progress); the
 * "transfer" step is simulated in mock mode so the progress UI has something honest to show.
 */
export function useUploadQueue(patientId: string | undefined) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const upload = useUploadDocument();
  const process = useProcessDocument();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const patch = useCallback((key: string, p: Partial<QueueItem>) => {
    if (!mounted.current) return;
    setItems((cur) => cur.map((i) => (i.key === key ? { ...i, ...p } : i)));
  }, []);

  const send = useCallback(
    async (item: QueueItem): Promise<boolean> => {
      if (!patientId) return false;
      patch(item.key, { state: "uploading", progress: 2, error: undefined });
      try {
        const dataUrl = await readAsDataUrl(item.file, (f) =>
          patch(item.key, { progress: Math.max(2, Math.round(f * 55)) }),
        );
        const extractedText = item.extractedText ?? (await readTextContent(item.file));
        const transferMs = Math.min(1800, Math.max(700, item.file.size / 1500));
        const tick = setInterval(
          () =>
            setItems((cur) =>
              cur.map((i) =>
                i.key === item.key && i.state === "uploading"
                  ? { ...i, progress: Math.min(94, i.progress + (40 * 90) / transferMs) }
                  : i,
              ),
            ),
          90,
        );
        let uploaded: { id: string } | undefined;
        try {
          [uploaded] = await Promise.all([
            upload.mutateAsync({
              patientId,
              type: item.type,
              fileName: item.file.name,
              mimeType: mimeOf(item.file),
              sizeBytes: item.file.size,
              dataUrl,
              extractedText,
            }),
            wait(transferMs),
          ]);
        } finally {
          clearInterval(tick);
        }
        // Straight away, the (mock) AI starts reading it. The list shows Processing -> Processed.
        if (uploaded) process.mutateAsync(uploaded.id).catch(() => undefined);
        patch(item.key, { state: "done", progress: 100 });
        setTimeout(() => {
          if (mounted.current) setItems((cur) => cur.filter((i) => i.key !== item.key));
        }, 2600);
        return true;
      } catch (e) {
        patch(item.key, { state: "error", error: errorMessage(e, "Upload failed. Please retry.") });
        return false;
      }
    },
    [patientId, patch, upload, process],
  );

  const addFiles = useCallback((files: File[]) => {
    const added: QueueItem[] = files.map((file) => {
      const problem = fileProblem(file);
      return {
        key: `q${++counter}`,
        file,
        type: guessDocumentType(file.name),
        state: problem ? "rejected" : "staged",
        progress: 0,
        error: problem ?? undefined,
      };
    });
    setItems((cur) => [...cur, ...added]);
    const bad = added.filter((i) => i.state === "rejected").length;
    if (bad)
      toast.error(bad === 1 ? "One file can't be uploaded" : `${bad} files can't be uploaded`);
  }, []);

  const uploadAll = useCallback(async () => {
    const todo = items.filter((i) => i.state === "staged" || i.state === "error");
    const results = await Promise.all(todo.map(send));
    const ok = results.filter(Boolean).length;
    if (ok) toast.success(ok === 1 ? "Document uploaded" : `${ok} documents uploaded`);
  }, [items, send]);

  const retry = useCallback(
    async (key: string) => {
      const item = items.find((i) => i.key === key);
      if (item && (await send(item))) toast.success("Document uploaded");
    },
    [items, send],
  );

  /** Fetch a bundled sample and push it through the same pipeline right away. */
  const addSample = useCallback(
    async (sample: SampleDocument) => {
      try {
        const file = await fetchSampleFile(sample);
        const item: QueueItem = {
          key: `q${++counter}`,
          file,
          type: sample.type,
          state: "staged",
          progress: 0,
          extractedText: sample.text,
        };
        setItems((cur) => [...cur, item]);
        if (await send(item)) toast.success(`${sample.title} added`);
      } catch (e) {
        toast.error(errorMessage(e, "We couldn't load that sample."));
      }
    },
    [send],
  );

  return {
    items,
    addFiles,
    uploadAll,
    retry,
    addSample,
    setType: (key: string, type: DocumentType) => patch(key, { type }),
    remove: (key: string) => setItems((cur) => cur.filter((i) => i.key !== key)),
    busy: items.some((i) => i.state === "uploading"),
  };
}
