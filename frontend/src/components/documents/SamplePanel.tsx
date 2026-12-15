"use client";

import {
  Download,
  FileText,
  FlaskConical,
  Pill,
  Mail,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SAMPLE_DOCUMENTS, type SampleDocument } from "@/lib/documents/samples";
import { IconTile, type IconTone } from "@/components/ui-extras";
import type { DocumentType } from "@/types";

const VISUALS: Partial<Record<DocumentType, { icon: LucideIcon; tone: IconTone }>> = {
  lab_report: { icon: FlaskConical, tone: "teal" },
  referral_letter: { icon: Mail, tone: "indigo" },
  prescription: { icon: Pill, tone: "violet" },
};

/** The 3 bundled SYNTHETIC documents: add one with a click, or download it to try the file picker. */
export function SamplePanel({
  id,
  onUse,
}: {
  id: string;
  onUse: (sample: SampleDocument) => void;
}) {
  return (
    <section
      id={id}
      aria-label="Sample documents"
      className="animate-fade-up space-y-3 rounded-3xl border bg-gradient-to-br from-primary/5 via-white/60 to-violet-500/5 p-4 sm:p-5"
    >
      <div className="flex items-start gap-2.5">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p className="text-sm text-muted-foreground">
          No file handy? These are <strong className="text-foreground">synthetic</strong> demo
          documents with made-up data. Add one instantly, or download it to try your own upload.
        </p>
      </div>
      <ul className="space-y-2.5">
        {SAMPLE_DOCUMENTS.map((s) => {
          const v = VISUALS[s.type] ?? { icon: FileText, tone: "emerald" as IconTone };
          return (
            <li
              key={s.id}
              data-testid="sample-card"
              className="lift flex flex-wrap items-center gap-3 rounded-2xl border bg-white/80 p-3.5"
            >
              <IconTile icon={v.icon} tone={v.tone} size="sm" />
              <div className="min-w-0 flex-1 basis-40">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {s.title}
                  <Badge variant="outline" className="text-[0.65rem] uppercase">
                    {s.format}
                  </Badge>
                </p>
                <p className="text-xs text-muted-foreground">{s.blurb}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => onUse(s)}>
                  Use this
                </Button>
                <a
                  href={s.url}
                  download={s.fileName}
                  aria-label={`Download ${s.title}`}
                  className="inline-flex size-8 items-center justify-center rounded-lg border bg-white/70 text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Download className="size-4" aria-hidden />
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
