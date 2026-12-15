"use client";

import { format, parseISO } from "date-fns";
import {
  Download,
  Eye,
  FileImage,
  FileText,
  FlaskConical,
  IdCard,
  Mail,
  Loader2,
  Pill,
  RotateCw,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ExtractionPreviewDialog } from "@/components/ai/ExtractionPreviewDialog";
import { errorMessage } from "@/components/common/ErrorState";
import { IconTile, type IconTone } from "@/components/ui-extras";
import { Button } from "@/components/ui/button";
import { DOC_TYPE_LABELS, fileKind, formatBytes, saveDataUrl } from "@/lib/documents/files";
import { useDownloadDocument, useProcessDocument } from "@/lib/hooks";
import type { DocumentType, PatientDocument } from "@/types";
import { DeleteDocumentDialog } from "./DeleteDocumentDialog";
import { DocumentPreviewDialog } from "./DocumentPreviewDialog";
import { DocumentStatusChip } from "./DocumentStatusChip";

const TYPE_VISUALS: Record<DocumentType, { icon: LucideIcon; tone: IconTone }> = {
  lab_report: { icon: FlaskConical, tone: "teal" },
  referral_letter: { icon: Mail, tone: "indigo" },
  prescription: { icon: Pill, tone: "violet" },
  insurance_card: { icon: IdCard, tone: "amber" },
  other: { icon: FileText, tone: "emerald" },
};

/**
 * Documents as rows with preview, download and (for the owner) delete.
 * `canDelete` hides delete for staff, who can only look. `patientView` adds the plain-words
 * "What we found" preview and the retry button for the owner.
 */
export function DocumentList({
  documents,
  canDelete = false,
  patientView = false,
}: {
  documents: PatientDocument[];
  canDelete?: boolean;
  patientView?: boolean;
}) {
  const [found, setFound] = useState<PatientDocument | null>(null);
  const process = useProcessDocument();
  const [preview, setPreview] = useState<PatientDocument | null>(null);
  const [removing, setRemoving] = useState<PatientDocument | null>(null);
  const download = useDownloadDocument();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function save(doc: PatientDocument) {
    setBusyId(doc.id);
    try {
      const f = await download.mutateAsync(doc.id);
      saveDataUrl(f.fileName, f.dataUrl);
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't download that file."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <ul className="space-y-3" aria-label="Documents">
        {documents.map((d, i) => {
          const v = TYPE_VISUALS[d.type];
          const Icon = fileKind(d.mimeType) === "image" ? FileImage : v.icon;
          return (
            <li
              key={d.id}
              data-testid="document-row"
              style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
              className="lift animate-fade-up flex flex-wrap items-center gap-3 rounded-2xl border bg-white/75 p-3.5 backdrop-blur sm:gap-4 sm:p-4"
            >
              <IconTile icon={Icon} tone={v.tone} />
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-medium" title={d.fileName}>
                  {d.fileName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {DOC_TYPE_LABELS[d.type]} · {formatBytes(d.sizeBytes)} · Uploaded{" "}
                  {format(parseISO(d.uploadedAt), "MMM d, yyyy")}
                </p>
              </div>
              <DocumentStatusChip status={d.status} />
              {patientView && d.status === "processing" && (
                <p
                  className="flex basis-full items-center gap-2 text-xs text-muted-foreground"
                  role="status"
                >
                  <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden />
                  Reading your document…
                </p>
              )}
              {patientView && d.status === "failed" && (
                <p className="flex basis-full flex-wrap items-center gap-2 text-xs text-rose-800">
                  {d.processingError ?? "We couldn't read this document."}
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={process.isPending}
                    onClick={() =>
                      process.mutate(d.id, {
                        onError: (e) => toast.error(errorMessage(e, "We couldn't read it again.")),
                      })
                    }
                  >
                    <RotateCw aria-hidden />
                    Try again
                  </Button>
                </p>
              )}
              <div className="flex items-center gap-1">
                {patientView && d.status === "processed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    data-testid="what-we-found"
                    aria-label={`What we found in ${d.fileName}`}
                    onClick={() => setFound(d)}
                  >
                    <Sparkles aria-hidden />
                    What we found
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Preview ${d.fileName}`}
                  onClick={() => setPreview(d)}
                >
                  <Eye aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Download ${d.fileName}`}
                  disabled={busyId === d.id}
                  onClick={() => save(d)}
                >
                  <Download aria-hidden />
                </Button>
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${d.fileName}`}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setRemoving(d)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <ExtractionPreviewDialog document={found} onClose={() => setFound(null)} />
      <DocumentPreviewDialog document={preview} onClose={() => setPreview(null)} />
      <DeleteDocumentDialog document={removing} onClose={() => setRemoving(null)} />
    </>
  );
}
