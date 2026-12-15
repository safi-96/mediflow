"use client";

import { format, parseISO } from "date-fns";
import { BadgeCheck, FilePenLine, NotebookText } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotesByPatient } from "@/lib/hooks";
import { draftNotes, officialNotes } from "@/lib/notes/record";
import { cn } from "@/lib/utils";
import type { ClinicalNote } from "@/types";
import { NoteStatusBadge } from "./NoteStatusBadge";

function snippet(n: ClinicalNote) {
  const t = (n.assessment || n.subjective || n.objective || n.plan).replace(/\[\d+\]/g, "").trim();
  return t.length > 160 ? `${t.slice(0, 160)}…` : t;
}

function Row({ n }: { n: ClinicalNote }) {
  return (
    <li
      data-testid="note-row"
      data-status={n.status}
      className="lift flex flex-wrap items-center gap-3 rounded-2xl border bg-white/75 p-3.5 backdrop-blur sm:p-4"
    >
      <div className="min-w-0 flex-1 basis-56 space-y-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {format(parseISO(n.approvedAt ?? n.updatedAt), "MMM d, yyyy")}
          <span className="text-xs font-normal text-muted-foreground">version {n.version}</span>
          <NoteStatusBadge status={n.status} />
        </p>
        <p className="line-clamp-2 text-sm text-muted-foreground">{snippet(n) || "Empty note"}</p>
      </div>
      <Link
        href={`/provider/encounters/${n.encounterId}/note`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {n.status === "approved" ? "Open" : "Review & edit"}
      </Link>
    </li>
  );
}

/** Notes for one patient. Only approved notes are the official record; drafts live in their own section. */
export function PatientNotesPanel({ patientId }: { patientId: string }) {
  const q = useNotesByPatient(patientId);

  if (q.isLoading)
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading notes">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-20 rounded-2xl" />
      </div>
    );
  if (q.isError)
    return (
      <ErrorState error={q.error} title="We couldn't load the notes" onRetry={() => q.refetch()} />
    );

  const official = officialNotes(q.data ?? []);
  const drafts = draftNotes(q.data ?? []);
  if (!official.length && !drafts.length)
    return (
      <EmptyState
        icon={NotebookText}
        title="No notes yet"
        description="Generate an AI draft from the AI summary tab, review it, and approve it to add it to the record."
      />
    );

  return (
    <div className="space-y-6">
      <section aria-label="Official record" className="space-y-3">
        <h3 className="flex items-center gap-2 font-heading text-base font-semibold">
          <BadgeCheck className="size-4 text-emerald-600" aria-hidden />
          Official record
        </h3>
        {official.length ? (
          <ul className="space-y-3" data-testid="official-notes">
            {official.map((n) => (
              <Row key={n.id} n={n} />
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            No approved notes yet. Drafts below are not part of the record.
          </p>
        )}
      </section>
      {drafts.length > 0 && (
        <section aria-label="Unapproved drafts" className="space-y-3">
          <h3
            className={cn("flex flex-wrap items-center gap-2 font-heading text-base font-semibold")}
          >
            <FilePenLine className="size-4 text-amber-600" aria-hidden />
            Unapproved drafts
            <span className="text-xs font-normal text-muted-foreground">
              — not part of the official record
            </span>
          </h3>
          <ul className="space-y-3" data-testid="draft-notes">
            {drafts.map((n) => (
              <Row key={n.id} n={n} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
