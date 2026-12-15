"use client";

import {
  AlertTriangle,
  FileSearch,
  FlaskConical,
  HeartPulse,
  Lightbulb,
  ListChecks,
  Pill,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { IconTile, type IconTone } from "@/components/ui-extras";
import { buildPatientSummary, type MergedItem } from "@/lib/ai/summary";
import { useDocuments, useExtractions, useIntakes } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { SourceRef } from "@/types";
import { AiDraftBanner } from "./AiDraftBanner";
import { ConfidenceMeter } from "./ConfidenceMeter";
import { SourceChip } from "./SourceChip";
import { SourceViewerDialog } from "./SourceViewerDialog";
import { StartNoteCard } from "./StartNoteCard";

// ---- checklist persisted in localStorage (a provider's working tick-list, not clinical data)
const listeners = new Set<() => void>();
const keyFor = (patientId: string) => `mediflow.ai.checklist.${patientId}`;
function readTicks(patientId: string): string {
  try {
    return localStorage.getItem(keyFor(patientId)) ?? "[]";
  } catch {
    return "[]";
  }
}
function useTicks(patientId: string) {
  const raw = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => readTicks(patientId),
    () => "[]",
  );
  const ticks = useMemo<string[]>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }, [raw]);
  const toggle = (item: string) => {
    const next = ticks.includes(item) ? ticks.filter((t) => t !== item) : [...ticks, item];
    try {
      localStorage.setItem(keyFor(patientId), JSON.stringify(next));
    } catch {
      /* private mode: ignore */
    }
    listeners.forEach((l) => l());
  };
  return { ticks, toggle };
}

function ItemRow({ item, onOpen }: { item: MergedItem; onOpen: (s: SourceRef) => void }) {
  const low = item.confidence !== undefined && item.confidence < 0.75;
  return (
    <li data-testid="summary-item" className="space-y-1.5 rounded-xl border bg-white/70 p-3">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 text-sm">
          <span className="font-medium">{item.label}</span>
          {item.detail && <span className="text-muted-foreground"> — {item.detail}</span>}
        </p>
        {item.confidence !== undefined ? (
          <ConfidenceMeter value={item.confidence} />
        ) : (
          <span className="text-xs font-medium text-muted-foreground">Patient-reported</span>
        )}
      </div>
      {(item.flags.length > 0 || low) && (
        <div className="flex flex-wrap gap-1.5">
          {low && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800">
              Check this
            </span>
          )}
          {item.flags.map((f) => (
            <span
              key={f}
              className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900"
            >
              {f}
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {item.sources.map((s, i) => (
          <SourceChip key={i} source={s} onOpen={onOpen} />
        ))}
      </div>
    </li>
  );
}

function Section({
  icon,
  tone,
  title,
  items,
  onOpen,
  index,
}: {
  icon: LucideIcon;
  tone: IconTone;
  title: string;
  items: MergedItem[];
  onOpen: (s: SourceRef) => void;
  index: number;
}) {
  return (
    <section
      aria-label={title}
      style={{ "--i": index } as React.CSSProperties}
      className="animate-fade-up rounded-2xl border bg-white/60 p-4 backdrop-blur"
    >
      <h3 className="mb-3 flex items-center gap-2.5 font-heading text-base font-semibold">
        <IconTile icon={icon} tone={tone} size="sm" />
        {title}
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {items.length}
        </span>
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing found in the documents or intake.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((it) => (
            <ItemRow key={it.key} item={it} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Provider "AI Summary": everything the mock AI read, merged, cited and clearly marked as a draft. */
export function AiSummaryPanel({ patientId }: { patientId: string }) {
  const ex = useExtractions(patientId);
  const docs = useDocuments(patientId);
  const intakes = useIntakes(patientId);
  const [open, setOpen] = useState<SourceRef | null>(null);
  const { ticks, toggle } = useTicks(patientId);

  const summary = useMemo(() => {
    if (!ex.data) return null;
    const fileNames = Object.fromEntries((docs.data ?? []).map((d) => [d.id, d.fileName]));
    // Same pick as the note drafter: the general form, else the most recently updated one.
    const submitted = (intakes.data ?? [])
      .filter((f) => f.status === "submitted")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const intake = submitted.find((f) => !f.appointmentId) ?? submitted[0];
    return buildPatientSummary({ extractions: ex.data, intake, fileNames });
  }, [ex.data, docs.data, intakes.data]);

  if (ex.isLoading || docs.isLoading || intakes.isLoading)
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading AI summary">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  if (ex.isError || !summary)
    return (
      <ErrorState
        error={ex.error}
        title="We couldn't load the AI summary"
        onRetry={() => ex.refetch()}
      />
    );

  const nothing = summary.documentCount === 0 && !summary.intakeSubmitted;
  const pending = (docs.data ?? []).filter((d) => d.status === "processing").length;

  return (
    <div className="space-y-4">
      <AiDraftBanner />
      <StartNoteCard patientId={patientId} />

      {nothing ? (
        <EmptyState
          icon={FileSearch}
          title="Nothing for the AI to summarise yet"
          description="Once the patient uploads a document (and it's processed) or submits an intake form, the summary appears here."
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Built from {summary.documentCount} processed document
            {summary.documentCount === 1 ? "" : "s"}
            {summary.intakeSubmitted ? " and the submitted intake form" : ""}.
            {pending > 0 && ` ${pending} more still processing.`} Click a source to see the exact
            text it came from.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            <Section
              index={0}
              icon={Pill}
              tone="violet"
              title="Medications"
              items={summary.medications}
              onOpen={setOpen}
            />
            <Section
              index={1}
              icon={AlertTriangle}
              tone="amber"
              title="Allergies"
              items={summary.allergies}
              onOpen={setOpen}
            />
            <Section
              index={2}
              icon={Stethoscope}
              tone="indigo"
              title="Conditions"
              items={summary.diagnoses}
              onOpen={setOpen}
            />
            <Section
              index={3}
              icon={HeartPulse}
              tone="teal"
              title="Vital signs"
              items={summary.vitals}
              onOpen={setOpen}
            />
            <Section
              index={4}
              icon={FlaskConical}
              tone="emerald"
              title="Lab results"
              items={summary.labs}
              onOpen={setOpen}
            />
            <Section
              index={5}
              icon={Lightbulb}
              tone="amber"
              title="Advice in the documents"
              items={summary.recommendations}
              onOpen={setOpen}
            />
          </div>

          <section
            aria-label="Missing information"
            className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4"
          >
            <h3 className="mb-1 flex items-center gap-2 font-heading text-base font-semibold">
              <ListChecks className="size-4 text-amber-700" aria-hidden />
              Missing information
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                {summary.missing.filter((m) => !ticks.includes(m)).length} open
              </span>
            </h3>
            <p className="mb-3 text-xs text-muted-foreground">
              Tick items off once you&apos;ve checked them with the patient.
            </p>
            {summary.missing.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                The AI didn&apos;t find anything missing.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {summary.missing.map((m, i) => {
                  const id = `missing-${patientId}-${i}`;
                  const done = ticks.includes(m);
                  return (
                    <li key={m} className="flex items-start gap-2.5 text-sm">
                      <Checkbox
                        id={id}
                        checked={done}
                        onCheckedChange={() => toggle(m)}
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
            )}
          </section>
        </>
      )}

      <SourceViewerDialog patientId={patientId} source={open} onClose={() => setOpen(null)} />
    </div>
  );
}
