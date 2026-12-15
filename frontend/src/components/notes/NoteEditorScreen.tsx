"use client";

import { format, parseISO } from "date-fns";
import {
  ArrowLeft,
  BadgeCheck,
  FilePenLine,
  GitCompare,
  ListChecks,
  NotebookPen,
  PenLine,
  Save,
  Sparkles,
  Stamp,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AiDraftBanner } from "@/components/ai/AiDraftBanner";
import { SourceChip } from "@/components/ai/SourceChip";
import { SourceViewerDialog } from "@/components/ai/SourceViewerDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState, errorMessage } from "@/components/common/ErrorState";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { diffWords } from "@/lib/ai/diff";
import { providerName } from "@/lib/appointments/format";
import { isApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  useAmendNote,
  useApproveNote,
  useDirectory,
  useEncounter,
  useMarkNoteEdited,
  useNotesByEncounter,
  usePatient,
  useStartAiNote,
  useStartBlankNote,
  useUpdateNote,
} from "@/lib/hooks";
import { splitCitations } from "@/lib/notes/record";
import { patientFullName } from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import type { ClinicalNote, Patient, SourceRef } from "@/types";
import { NoteStatusBadge } from "./NoteStatusBadge";
import { NoteStepper } from "./NoteStepper";
import { useAuditNoteView } from "./useAuditNoteView";

type Field = "subjective" | "objective" | "assessment" | "plan";
const FIELDS: Array<{ key: Field; letter: string; title: string; hint: string }> = [
  { key: "subjective", letter: "S", title: "Subjective", hint: "What the patient reports" },
  { key: "objective", letter: "O", title: "Objective", hint: "Measurements, results, findings" },
  { key: "assessment", letter: "A", title: "Assessment", hint: "Your clinical impression" },
  { key: "plan", letter: "P", title: "Plan", hint: "Next steps and follow-up" },
];

/** Citation numbers used in a piece of text, in order, once each. */
function citedNumbers(text: string, sources: SourceRef[]) {
  const seen = new Set<number>();
  for (const p of splitCitations(text))
    if ("cite" in p && p.cite >= 1 && p.cite <= sources.length) seen.add(p.cite);
  return [...seen];
}

function DiffView({ original, edited }: { original: string; edited: string }) {
  const parts = useMemo(() => diffWords(original, edited), [original, edited]);
  const changed = parts.some((p) => p.type !== "same");
  return (
    <div
      data-testid="diff-view"
      className="rounded-lg border border-dashed bg-muted/40 p-3 text-sm leading-relaxed whitespace-pre-wrap"
    >
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <GitCompare className="size-3.5" aria-hidden />
        {changed ? "Changes from the AI draft" : "Same as the AI draft"}
      </p>
      {parts.map((p, i) =>
        p.type === "add" ? (
          <ins
            key={i}
            data-testid="diff-add"
            className="rounded bg-emerald-100 text-emerald-900 no-underline"
          >
            {p.text}
          </ins>
        ) : p.type === "del" ? (
          <del key={i} data-testid="diff-del" className="rounded bg-rose-100 text-rose-800">
            {p.text}
          </del>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </div>
  );
}

/** Read-only text with `[n]` turned into clickable source chips. */
function CitedText({
  text,
  sources,
  onOpen,
}: {
  text: string;
  sources: SourceRef[];
  onOpen: (s: SourceRef) => void;
}) {
  if (!text.trim()) return <p className="text-sm text-muted-foreground">Nothing written.</p>;
  return (
    <p className="text-sm leading-relaxed whitespace-pre-wrap">
      {splitCitations(text).map((p, i) => {
        if ("text" in p) return <span key={i}>{p.text}</span>;
        const s = sources[p.cite - 1];
        if (!s) return <span key={i}>[{p.cite}]</span>;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onOpen(s)}
            aria-label={`Open source ${p.cite}`}
            className="mx-0.5 rounded bg-primary/10 px-1 align-baseline text-xs font-semibold text-primary hover:bg-primary/20 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            [{p.cite}]
          </button>
        );
      })}
    </p>
  );
}

function Editor({
  note,
  patient,
  versions,
  onPickVersion,
  canEdit,
  canApprove,
  signer,
}: {
  note: ClinicalNote;
  patient: Patient;
  versions: ClinicalNote[];
  onPickVersion: (id: string) => void;
  canEdit: boolean;
  canApprove: boolean;
  signer?: string;
}) {
  const update = useUpdateNote();
  const markEdited = useMarkNoteEdited();
  const approve = useApproveNote();
  const amend = useAmendNote();

  const [text, setText] = useState<Record<Field, string>>({
    subjective: note.subjective,
    objective: note.objective,
    assessment: note.assessment,
    plan: note.plan,
  });
  const [resolved, setResolved] = useState<string[]>(note.missingResolved);
  // When the saved note changes (after Save, Mark as reviewed, ...) start from it again. Done during
  // render so the other bits of local state (diff toggle, open dialogs) survive a save.
  const [seen, setSeen] = useState(note.updatedAt);
  if (seen !== note.updatedAt) {
    setSeen(note.updatedAt);
    setText({
      subjective: note.subjective,
      objective: note.objective,
      assessment: note.assessment,
      plan: note.plan,
    });
    setResolved(note.missingResolved);
  }
  const [showDiff, setShowDiff] = useState(false);
  const [source, setSource] = useState<SourceRef | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [amendOpen, setAmendOpen] = useState(false);

  const approved = note.status === "approved";
  const readOnly = approved || !canEdit;
  const dirty =
    FIELDS.some((f) => text[f.key] !== note[f.key]) ||
    resolved.length !== note.missingResolved.length ||
    resolved.some((r) => !note.missingResolved.includes(r));
  const open = note.missingInformation.filter((m) => !resolved.includes(m));
  const busy = update.isPending || markEdited.isPending || approve.isPending || amend.isPending;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    try {
      await update.mutateAsync({ id: note.id, patch: { ...text, missingResolved: resolved } });
      toast.success("Draft saved");
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't save the draft."));
    }
  }
  async function review() {
    try {
      await markEdited.mutateAsync(note.id);
      toast.success("Marked as reviewed. It can now be approved.");
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't update the note."));
    }
  }
  async function sign() {
    try {
      await approve.mutateAsync(note.id);
      setApproveOpen(false);
      setReviewed(false);
      toast.success("Note approved and signed. It's now part of the record.");
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't approve the note."));
    }
  }
  async function startAmend() {
    try {
      const next = await amend.mutateAsync(note.id);
      setAmendOpen(false);
      onPickVersion(next.id);
      toast.success(
        "Amendment started. The approved version stays in the record until you approve this one.",
      );
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't start an amendment."));
    }
  }

  const latest = versions[versions.length - 1];
  const canAmend = approved && canEdit && latest?.id === note.id;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <NoteStatusBadge status={note.status} />
        <NoteStepper status={note.status} />
        {versions.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Versions">
            {versions.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onPickVersion(v.id)}
                aria-pressed={v.id === note.id}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                  v.id === note.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                v{v.version}
                {v.status === "approved" ? " · approved" : " · draft"}
              </button>
            ))}
          </div>
        )}
      </div>

      {approved ? (
        <div
          role="note"
          data-testid="approved-banner"
          className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-emerald-950 sm:p-4"
        >
          <BadgeCheck className="size-5 shrink-0 text-emerald-600" aria-hidden />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">
              Approved &amp; signed{signer ? ` by ${signer}` : ""}
            </span>
            {note.approvedAt &&
              ` on ${format(parseISO(note.approvedAt), "MMM d, yyyy 'at' h:mm a")}`}
            . This version is read-only.
          </p>
          {canAmend && (
            <Button variant="outline" onClick={() => setAmendOpen(true)} data-testid="amend">
              <PenLine aria-hidden />
              Amend note
            </Button>
          )}
        </div>
      ) : note.aiGenerated ? (
        <AiDraftBanner className="mb-4">
          Edit the draft below, check each claim against its source, then approve it. Until then it
          is not part of the medical record.
        </AiDraftBanner>
      ) : (
        <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
          This note is an unapproved draft. It isn&apos;t part of the medical record until a
          provider approves it.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          {note.aiOriginal && !approved && (
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={showDiff}
                onCheckedChange={(v) => setShowDiff(!!v)}
                data-testid="toggle-diff"
              />
              Show changes vs AI draft
            </label>
          )}
          {FIELDS.map((f, i) => {
            const cited = citedNumbers(text[f.key], note.sources);
            return (
              <section
                key={f.key}
                aria-label={f.title}
                style={{ "--i": i } as React.CSSProperties}
                className="animate-fade-up space-y-2 rounded-2xl border bg-white/75 p-4 backdrop-blur"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-[linear-gradient(135deg,var(--brand-from),var(--brand-to))] font-heading text-sm font-semibold text-white">
                    {f.letter}
                  </span>
                  <div className="min-w-0">
                    <label
                      htmlFor={`soap-${f.key}`}
                      className="block font-heading text-base font-semibold"
                    >
                      {f.title}
                    </label>
                    <p className="text-xs text-muted-foreground">{f.hint}</p>
                  </div>
                </div>
                {readOnly ? (
                  <div data-testid={`soap-${f.key}-readonly`}>
                    <CitedText text={text[f.key]} sources={note.sources} onOpen={setSource} />
                  </div>
                ) : (
                  <Textarea
                    id={`soap-${f.key}`}
                    data-testid={`soap-${f.key}`}
                    value={text[f.key]}
                    onChange={(e) => setText((t) => ({ ...t, [f.key]: e.target.value }))}
                    className="min-h-28 text-sm leading-relaxed"
                    placeholder={`Write the ${f.title.toLowerCase()} section…`}
                  />
                )}
                {showDiff && note.aiOriginal && !approved && (
                  <DiffView original={note.aiOriginal[f.key]} edited={text[f.key]} />
                )}
                {cited.length > 0 && !readOnly && (
                  <div className="flex flex-wrap gap-1.5" aria-label={`${f.title} sources`}>
                    {cited.map((n) => (
                      <SourceChip key={n} n={n} source={note.sources[n - 1]} onOpen={setSource} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <aside
          className="min-w-0 space-y-4 lg:sticky lg:top-4 lg:self-start"
          aria-label="Sources and checklist"
        >
          <section className="rounded-2xl border bg-white/75 p-4 backdrop-blur">
            <h3 className="mb-2 flex items-center gap-2 font-heading text-base font-semibold">
              <Sparkles className="size-4 text-primary" aria-hidden />
              Sources
            </h3>
            {note.sources.length === 0 ? (
              <p className="text-sm text-muted-foreground">This note cites no sources.</p>
            ) : (
              <ol className="space-y-2" data-testid="source-list">
                {note.sources.map((s, i) => (
                  <li key={i} className="space-y-1 text-xs">
                    <SourceChip n={i + 1} source={s} onOpen={setSource} />
                    <p className="line-clamp-2 text-muted-foreground">“{s.snippet}”</p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {note.missingInformation.length > 0 && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <h3 className="mb-2 flex items-center gap-2 font-heading text-base font-semibold">
                <ListChecks className="size-4 text-amber-700" aria-hidden />
                Missing information
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                  {open.length} open
                </span>
              </h3>
              <ul className="space-y-1.5">
                {note.missingInformation.map((m, i) => {
                  const done = resolved.includes(m);
                  const id = `note-missing-${i}`;
                  return (
                    <li key={m} className="flex items-start gap-2.5 text-sm">
                      <Checkbox
                        id={id}
                        checked={done}
                        disabled={readOnly}
                        onCheckedChange={() =>
                          setResolved((r) => (r.includes(m) ? r.filter((x) => x !== m) : [...r, m]))
                        }
                        className="mt-0.5"
                      />
                      <label
                        htmlFor={id}
                        className={cn(
                          "cursor-pointer",
                          done && "text-muted-foreground line-through",
                        )}
                      >
                        {m}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {!approved && canEdit && (
        <div className="sticky bottom-3 z-10 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white/90 p-3 shadow-lg backdrop-blur-xl">
          <p className="text-xs text-muted-foreground" role="status">
            {dirty ? "You have unsaved changes." : "All changes saved."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={save}
              disabled={!dirty || busy}
              data-testid="save-draft"
            >
              <Save aria-hidden />
              Save draft
            </Button>
            {note.status === "ai_draft" && (
              <Button
                variant="outline"
                onClick={review}
                disabled={dirty || busy}
                data-testid="mark-edited"
                title={dirty ? "Save your changes first" : undefined}
              >
                <FilePenLine aria-hidden />
                Mark as reviewed
              </Button>
            )}
            {canApprove && (
              <Button
                className="bg-brand shine"
                onClick={() => setApproveOpen(true)}
                disabled={note.status !== "provider_edited" || dirty || busy}
                data-testid="approve"
                title={
                  dirty
                    ? "Save your changes first"
                    : note.status === "ai_draft"
                      ? "Edit the draft or mark it as reviewed first"
                      : undefined
                }
              >
                <Stamp aria-hidden />
                Approve &amp; sign
              </Button>
            )}
          </div>
        </div>
      )}

      <Dialog
        open={approveOpen}
        onOpenChange={(o) => {
          setApproveOpen(o);
          if (!o) setReviewed(false);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve &amp; sign this note?</DialogTitle>
            <DialogDescription>
              Approving adds this note to {patientFullName(patient)}&apos;s official record. It
              becomes read-only; later changes need an amendment.
            </DialogDescription>
          </DialogHeader>
          {open.length > 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              {open.length} missing-information item{open.length === 1 ? " is" : "s are"} still
              unchecked.
            </p>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <Checkbox
              checked={reviewed}
              onCheckedChange={(v) => setReviewed(!!v)}
              data-testid="confirm-reviewed"
              className="mt-0.5"
            />
            I have reviewed this note
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-brand shine"
              disabled={!reviewed || approve.isPending}
              onClick={sign}
              data-testid="confirm-approve"
            >
              <Stamp aria-hidden />
              {approve.isPending ? "Signing…" : "Approve & sign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={amendOpen} onOpenChange={setAmendOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Amend this approved note?</DialogTitle>
            <DialogDescription>
              This starts a new version. The approved version stays in the record until you approve
              the new one.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAmendOpen(false)}>
              Cancel
            </Button>
            <Button onClick={startAmend} disabled={amend.isPending} data-testid="confirm-amend">
              Start amendment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SourceViewerDialog patientId={patient.id} source={source} onClose={() => setSource(null)} />
    </>
  );
}

/** `/provider/encounters/[id]/note`: review, edit, approve (or amend) the note for a visit. */
export function NoteEditorScreen() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const enc = useEncounter(id);
  const patient = usePatient(enc.data?.patientId);
  const notes = useNotesByEncounter(id);
  const dir = useDirectory();
  const startAi = useStartAiNote();
  const startBlank = useStartBlankNote();
  const [picked, setPicked] = useState<string | null>(null);
  const versions = useMemo(
    () => [...(notes.data ?? [])].sort((a, b) => a.version - b.version),
    [notes.data],
  );
  const current = versions.find((v) => v.id === picked) ?? versions[versions.length - 1];
  useAuditNoteView(current?.id);

  const back = (
    <Link
      href={enc.data ? `/provider/patients/${enc.data.patientId}?tab=notes` : "/provider/patients"}
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 mb-3")}
    >
      <ArrowLeft aria-hidden />
      Back to patient
    </Link>
  );

  if (enc.isLoading || (enc.data && (patient.isLoading || notes.isLoading)))
    return (
      <div aria-busy="true" aria-label="Loading note" className="space-y-3">
        {back}
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );

  const err = enc.error ?? patient.error ?? notes.error;
  if (err || !enc.data || !patient.data) {
    const code = isApiError(err) ? err.code : undefined;
    return (
      <>
        {back}
        {code === "not_found" || (!err && !enc.data) ? (
          <EmptyState
            icon={NotebookPen}
            title="Encounter not found"
            description="This visit doesn't exist or the link is out of date."
          />
        ) : (
          <ErrorState
            error={err}
            title={code === "forbidden" ? "You can't open this note" : "We couldn't load the note"}
            onRetry={() => {
              enc.refetch();
              notes.refetch();
            }}
          />
        )}
      </>
    );
  }

  const encounter = enc.data;
  const signerProvider = current?.approvedBy
    ? dir.providers.find((p) => p.userId === current.approvedBy)
    : undefined;
  const signer = signerProvider ? providerName(signerProvider) : undefined;

  return (
    <>
      {back}
      <header className="mb-5 animate-fade-up">
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          Visit note · {patientFullName(patient.data)}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {format(parseISO(encounter.start), "EEEE, MMM d, yyyy")}
          {encounter.reason ? ` · ${encounter.reason}` : ""}
        </p>
      </header>

      {current ? (
        <Editor
          key={current.id}
          note={current}
          patient={patient.data}
          versions={versions}
          onPickVersion={setPicked}
          canEdit={can("note.edit")}
          canApprove={can("note.approve")}
          signer={signer}
        />
      ) : (
        <EmptyState
          icon={NotebookPen}
          title="No note for this visit yet"
          description="Let the AI draft one from the patient's documents and intake form, or start from a blank note."
          action={
            can("note.edit") && (
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  className="bg-brand shine"
                  disabled={startAi.isPending}
                  onClick={() =>
                    startAi.mutate(
                      {
                        patientId: encounter.patientId,
                        ...(encounter.appointmentId
                          ? { appointmentId: encounter.appointmentId }
                          : {}),
                      },
                      {
                        onError: (e) =>
                          toast.error(errorMessage(e, "We couldn't create the draft.")),
                      },
                    )
                  }
                >
                  <Sparkles aria-hidden />
                  Generate AI draft
                </Button>
                <Button
                  variant="outline"
                  disabled={startBlank.isPending}
                  onClick={() =>
                    startBlank.mutate(
                      { encounterId: encounter.id, patientId: encounter.patientId },
                      {
                        onError: (e) =>
                          toast.error(errorMessage(e, "We couldn't create the note.")),
                      },
                    )
                  }
                >
                  <NotebookPen aria-hidden />
                  Start blank note
                </Button>
              </div>
            )
          }
        />
      )}
    </>
  );
}
