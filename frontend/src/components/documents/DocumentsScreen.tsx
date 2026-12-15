"use client";

import { FileText, FolderOpen, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DOC_TYPE_LABELS } from "@/lib/documents/files";
import { useAuth } from "@/lib/auth";
import { useDocuments } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { DocumentTypeSchema, type DocumentType } from "@/types";
import { DocumentList } from "./DocumentList";
import { DocumentUploader } from "./DocumentUploader";

/** `/portal/documents`: upload, see status, preview, download and delete your own documents. */
export function DocumentsScreen() {
  const { user } = useAuth();
  const patientId = user?.patientId;
  const q = useDocuments(patientId);
  const [filter, setFilter] = useState<DocumentType | "all">("all");

  const all = q.data ?? [];
  const shown = filter === "all" ? all : all.filter((d) => d.type === filter);
  const present = DocumentTypeSchema.options.filter((t) => all.some((d) => d.type === t));

  return (
    <>
      <PageHeader
        eyebrow="Patient portal"
        title="My documents"
        description="Upload lab results, referral letters and prescriptions. Your care team can see them before your visit."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section aria-labelledby="upload-title" className="min-w-0 space-y-3">
          <h2 id="upload-title" className="font-heading text-lg font-semibold">
            Upload
          </h2>
          <DocumentUploader patientId={patientId} />
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden />
            Demo only: use synthetic files, never real health records. Every view, download and
            delete is logged.
          </p>
        </section>

        <section aria-labelledby="docs-title" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="docs-title" className="font-heading text-lg font-semibold">
              Your documents{" "}
              {q.data && (
                <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 align-middle text-xs font-medium text-primary tabular-nums">
                  {all.length}
                </span>
              )}
            </h2>
            {present.length > 1 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
                {(["all", ...present] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={filter === t}
                    onClick={() => setFilter(t)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      filter === t
                        ? "border-transparent bg-[linear-gradient(135deg,var(--brand-from),var(--brand-to))] text-white shadow-sm"
                        : "bg-white/70 text-muted-foreground hover:bg-white hover:text-foreground",
                    )}
                  >
                    {t === "all" ? "All" : DOC_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {q.isLoading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading documents">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[4.5rem] rounded-2xl" />
              ))}
            </div>
          ) : q.isError ? (
            <Card>
              <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isFetching} />
            </Card>
          ) : all.length === 0 ? (
            <Card>
              <EmptyState
                icon={FolderOpen}
                title="No documents yet"
                description="Drop a file on the left, or try a sample document to see how it works."
              />
            </Card>
          ) : shown.length === 0 ? (
            <Card>
              <EmptyState
                icon={FileText}
                title="Nothing of that type"
                description="Try another filter."
              />
            </Card>
          ) : (
            <DocumentList documents={shown} canDelete patientView />
          )}
        </section>
      </div>
    </>
  );
}
