"use client";

import {
  CheckCircle2,
  CircleAlert,
  FileText,
  Loader2,
  RotateCw,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { Spotlight } from "@/components/ui-extras";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ACCEPT_ATTR, ACCEPT_HINT, DOC_TYPE_LABELS, formatBytes } from "@/lib/documents/files";
import { cn } from "@/lib/utils";
import { DocumentTypeSchema, type DocumentType } from "@/types";
import { SamplePanel } from "./SamplePanel";
import { useUploadQueue, type QueueItem } from "./useUploadQueue";

const TYPE_ITEMS = DocumentTypeSchema.options.map((t) => ({ value: t, label: DOC_TYPE_LABELS[t] }));

/** Drag-and-drop uploader: stage files, pick a type for each, upload with progress. */
export function DocumentUploader({ patientId }: { patientId: string | undefined }) {
  const q = useUploadQueue(patientId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const staged = q.items.filter((i) => i.state === "staged" || i.state === "error").length;

  function pick(list: FileList | null) {
    if (list?.length) q.addFiles(Array.from(list));
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      <Spotlight className="rounded-3xl">
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload documents: drop files here or press Enter to browse"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files);
          }}
          data-dragging={dragging}
          className={cn(
            "group relative flex cursor-pointer flex-col items-center gap-3 overflow-hidden rounded-3xl border-2 border-dashed border-primary/30 bg-white/60 px-6 py-10 text-center backdrop-blur transition-all outline-none",
            "hover:border-primary/60 hover:bg-white/80 focus-visible:ring-3 focus-visible:ring-ring/50",
            "data-[dragging=true]:scale-[1.01] data-[dragging=true]:border-primary data-[dragging=true]:bg-primary/5 data-[dragging=true]:shadow-[0_0_0_6px_oklch(0.7_0.14_200/0.15)]",
          )}
        >
          <span
            aria-hidden
            className="bg-brand animate-float flex size-16 items-center justify-center rounded-2xl text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.3),0_14px_30px_-12px_oklch(0.45_0.14_240/0.8)]"
          >
            <UploadCloud className="size-8" />
          </span>
          <div>
            <p className="font-heading text-lg font-semibold">
              {dragging ? "Drop to add" : "Drag & drop your documents"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              or{" "}
              <span className="font-medium text-primary underline-offset-2 group-hover:underline">
                browse files
              </span>{" "}
              · {ACCEPT_HINT}
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT_ATTR}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            data-testid="file-input"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => pick(e.target.files)}
          />
        </div>
      </Spotlight>

      {q.items.length > 0 && (
        <ul className="space-y-2.5" aria-label="Files to upload" aria-live="polite">
          {q.items.map((item) => (
            <QueueRow
              key={item.key}
              item={item}
              onType={(t) => q.setType(item.key, t)}
              onRemove={() => q.remove(item.key)}
              onRetry={() => q.retry(item.key)}
            />
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          onClick={() => setSamplesOpen((o) => !o)}
          aria-expanded={samplesOpen}
          aria-controls="sample-panel"
        >
          <Sparkles aria-hidden />
          Use sample document
        </Button>
        {staged > 0 && (
          <Button onClick={q.uploadAll} disabled={q.busy}>
            {q.busy ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <UploadCloud aria-hidden />
            )}
            {q.busy ? "Uploading…" : `Upload ${staged} file${staged === 1 ? "" : "s"}`}
          </Button>
        )}
      </div>

      {samplesOpen && <SamplePanel id="sample-panel" onUse={q.addSample} />}
    </div>
  );
}

function QueueRow({
  item,
  onType,
  onRemove,
  onRetry,
}: {
  item: QueueItem;
  onType: (t: DocumentType) => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const bad = item.state === "rejected" || item.state === "error";
  return (
    <li
      data-testid="queue-row"
      data-state={item.state}
      className={cn(
        "animate-fade-up rounded-2xl border bg-white/80 p-3 backdrop-blur",
        bad && "border-rose-200 bg-rose-50/70",
        item.state === "done" && "border-emerald-200 bg-emerald-50/70",
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            bad
              ? "bg-rose-100 text-rose-700"
              : item.state === "done"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-primary/10 text-primary",
          )}
        >
          {bad ? (
            <CircleAlert className="size-4.5" />
          ) : item.state === "done" ? (
            <CheckCircle2 className="size-4.5" />
          ) : (
            <FileText className="size-4.5" />
          )}
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <p className="truncate text-sm font-medium" title={item.file.name}>
            {item.file.name}
          </p>
          <p className={cn("text-xs", bad ? "text-rose-800" : "text-muted-foreground")}>
            {item.state === "rejected" || item.state === "error"
              ? item.error
              : item.state === "done"
                ? "Uploaded"
                : item.state === "uploading"
                  ? `${item.progress < 56 ? "Reading file" : "Uploading"}… ${Math.round(item.progress)}%`
                  : formatBytes(item.file.size)}
          </p>
        </div>

        {item.state === "staged" && (
          <Select
            items={TYPE_ITEMS}
            value={item.type}
            onValueChange={(v) => v && onType(v as DocumentType)}
          >
            <SelectTrigger className="w-44" aria-label={`Document type for ${item.file.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_ITEMS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {item.state === "error" && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RotateCw aria-hidden />
            Retry
          </Button>
        )}
        {(item.state === "staged" || item.state === "rejected" || item.state === "error") && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${item.file.name}`}
            onClick={onRemove}
          >
            <X aria-hidden />
          </Button>
        )}
      </div>
      {item.state === "uploading" && (
        <div
          role="progressbar"
          aria-label={`Uploading ${item.file.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(item.progress)}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-primary/10"
        >
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,var(--brand-from),var(--brand-to))] transition-[width] duration-150 ease-out motion-reduce:transition-none"
            style={{ width: `${item.progress}%` }}
          />
        </div>
      )}
    </li>
  );
}
