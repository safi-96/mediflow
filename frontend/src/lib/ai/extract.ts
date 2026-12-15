import { ExtractionResultSchema, type ExtractionResult } from "@/types";
import type { DocumentType, SourceRef } from "@/types";

/**
 * MOCK AI document reader. Deterministic: the same text always gives the same result.
 * It looks for the layouts used by the 3 sample documents (lab table, referral letter, medication
 * list) plus a few generic patterns, so a plain-text file of your own works too. The real LLM
 * implementation will return the same `ExtractionResult` shape behind the same `api.ai` interface.
 *
 * Confidence is a fixed score per pattern: tables and labelled lists are very reliable, free text
 * less so, and anything inferred (not stated) the least.
 */
export interface ExtractContext {
  documentId: string;
  documentType: DocumentType;
  /** Used for the "does this document belong to this patient?" check. */
  patient?: { givenNames: string[]; family: string; birthDate?: string };
  now: string;
}

const CONF = { table: 0.97, labelled: 0.95, field: 0.96, narrative: 0.84, inferred: 0.7 } as const;

const TYPE_KIND: Record<DocumentType, string> = {
  lab_report: "Lab report",
  referral_letter: "Referral letter",
  prescription: "Medication list",
  insurance_card: "Insurance card",
  other: "Document",
};

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const clean = (s: string) => s.replace(/[.;\s]+$/g, "").trim();
const DOSE = String.raw`\d[\d.,]*\s*(?:mg|mcg|g|IU|ml|units?)(?:\/\w+)?`;

function detectKind(text: string, type: DocumentType): string {
  if (/laboratory report|lab report/i.test(text)) return "Lab report";
  if (/referral letter/i.test(text)) return "Referral letter";
  if (/medication list/i.test(text)) return "Medication list";
  return TYPE_KIND[type];
}

export function extractFromText(text: string, ctx: ExtractContext): ExtractionResult {
  const lines = text.split(/\r?\n/);
  const kind = detectKind(text, ctx.documentType);
  const src = (line: string): SourceRef => ({
    documentId: ctx.documentId,
    kind: "document",
    page: 1,
    snippet: line.trim(),
    label: kind,
  });

  const out = {
    demographicsHints: [] as ExtractionResult["demographicsHints"],
    medications: [] as ExtractionResult["medications"],
    allergies: [] as ExtractionResult["allergies"],
    diagnoses: [] as ExtractionResult["diagnoses"],
    vitals: [] as ExtractionResult["vitals"],
    labResults: [] as ExtractionResult["labResults"],
    recommendations: [] as ExtractionResult["recommendations"],
  };
  const hint = (field: string, value: string, line: string, confidence: number = CONF.field) =>
    out.demographicsHints.push({ field, value, confidence, source: src(line) });

  let inAllergies = false;
  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      inAllergies = false;
      return;
    }

    // ---- identity / dates
    let m = /Patient:\s*(.+?)\s+DOB:\s*(\d{4}-\d{2}-\d{2})(?:\s+Sex:\s*([A-Za-z]))?/.exec(line);
    if (m) {
      hint("Name", m[1].trim(), line);
      hint("Date of birth", m[2], line);
      if (m[3]) hint("Sex", m[3].toUpperCase(), line);
    }
    m = /^Re:\s*(.+?),\s*DOB\s*(\d{4}-\d{2}-\d{2})(?:,\s*MRN\s*(\S+))?/.exec(line);
    if (m) {
      hint("Name", m[1].trim(), line);
      hint("Date of birth", m[2], line);
      if (m[3]) hint("MRN", m[3], line);
    }
    m = /MRN:\s*([A-Z]{2}-\d+)/.exec(line);
    if (m && !out.demographicsHints.some((h) => h.field === "MRN")) hint("MRN", m[1], line);
    m = /Collected:\s*(\d{4}-\d{2}-\d{2})/.exec(line);
    if (m) hint("Collection date", m[1], line);
    m = /^Date:\s*(\d{4}-\d{2}-\d{2})/.exec(line);
    if (m) hint("Document date", m[1], line);

    // ---- lab table: "Name   value unit   range   HIGH|LOW|normal"
    m = /^([A-Za-z][A-Za-z0-9 ()/,-]*?)\s{2,}(.+?)\s+(HIGH|LOW|normal)\s*$/.exec(line);
    if (m) {
      const v = /^([<>]?\d+(?:\.\d+)?)\s*([A-Za-z%µ][\w/%µ.]*)?\s*(.*)$/.exec(m[2]);
      if (v)
        out.labResults.push({
          name: m[1].trim(),
          value: v[1],
          ...(v[2] ? { unit: v[2] } : {}),
          flag: m[3].toLowerCase(),
          ...(v[3] ? { referenceRange: v[3].trim() } : {}),
          confidence: CONF.table,
          source: src(line),
        });
    }

    // ---- vitals
    m = /Blood pressure\s*:?\s*(\d{2,3})\s*\/\s*(\d{2,3})/i.exec(line);
    if (m) {
      const confidence = /^Blood pressure/i.test(line) ? CONF.labelled : CONF.narrative;
      out.vitals.push(
        {
          name: "Systolic blood pressure",
          value: +m[1],
          unit: "mmHg",
          confidence,
          source: src(line),
        },
        {
          name: "Diastolic blood pressure",
          value: +m[2],
          unit: "mmHg",
          confidence,
          source: src(line),
        },
      );
    }
    m = /(?:Heart rate|Pulse)\s*:?\s*(\d{2,3})\s*(?:bpm)?/i.exec(line);
    if (m)
      out.vitals.push({
        name: "Heart rate",
        value: +m[1],
        unit: "bpm",
        confidence: CONF.narrative,
        source: src(line),
      });
    m = /Temp(?:erature)?\s*:?\s*(\d{2}(?:\.\d)?)\s*°?\s*([CF])\b/i.exec(line);
    if (m)
      out.vitals.push({
        name: "Temperature",
        value: +m[1],
        unit: `°${m[2].toUpperCase()}`,
        confidence: CONF.narrative,
        source: src(line),
      });
    m = /Weight\s*:?\s*(\d{2,3}(?:\.\d)?)\s*(kg|lb)\b/i.exec(line);
    if (m)
      out.vitals.push({
        name: "Weight",
        value: +m[1],
        unit: m[2].toLowerCase(),
        confidence: CONF.narrative,
        source: src(line),
      });
    m = /(?:SpO2|Oxygen saturation)\s*:?\s*(\d{2,3})\s*%/i.exec(line);
    if (m)
      out.vitals.push({
        name: "Oxygen saturation",
        value: +m[1],
        unit: "%",
        confidence: CONF.narrative,
        source: src(line),
      });

    // ---- medications
    if (/^STOPPED:/i.test(line)) return;
    m = new RegExp(
      String.raw`^\d+\.\s+(.+?)\s+(${DOSE})\s*([A-Za-z]*)\s+-\s+(.+?)(?:\s+-\s+.*)?$`,
      "i",
    ).exec(line);
    if (m)
      out.medications.push({
        name: m[1].trim(),
        dose: m[2].replace(/\s+/g, " "),
        frequency: m[4].trim(),
        confidence: CONF.labelled,
        source: src(line),
      });
    m = /^Medications?:\s*(.+)$/i.exec(line);
    if (m && !/^none/i.test(m[1])) {
      for (const part of clean(m[1]).split(/\s*,\s*/)) {
        const p = new RegExp(
          String.raw`^([A-Za-z][A-Za-z -]*?)(?:\s+(${DOSE}))?(?:\s+(.*))?$`,
          "i",
        ).exec(part);
        if (!p) continue;
        const freq = (p[3] ?? "").replace(/^(tablets?|capsules?|inhaler|puffs?)\s*/i, "").trim();
        out.medications.push({
          name: cap(p[1].trim()),
          ...(p[2] ? { dose: p[2].replace(/\s+/g, " ") } : {}),
          ...(freq ? { frequency: freq } : {}),
          confidence: CONF.narrative,
          source: src(line),
        });
      }
    }

    // ---- allergies
    if (/^ALLERGIES\b/i.test(line)) inAllergies = true;
    else if (inAllergies) {
      m = /^-\s*([^:]+):\s*(.+)$/.exec(line);
      if (m)
        out.allergies.push({
          substance: m[1].trim(),
          reaction: m[2].trim(),
          confidence: CONF.labelled,
          source: src(line),
        });
    }
    m = /^Allergies?:\s*(.+)$/i.exec(line);
    if (m && !/^(none|nkda|no known)/i.test(m[1])) {
      const a = /^(.+?)\s*\((.+?)\)/.exec(clean(m[1]));
      out.allergies.push({
        substance: cap((a?.[1] ?? clean(m[1])).trim()),
        ...(a ? { reaction: a[2].trim() } : {}),
        confidence: CONF.narrative,
        source: src(line),
      });
    }

    // ---- diagnoses
    m = /^(?:Past history|Diagnos[ie]s|Assessment|Impression):\s*(.+)$/i.exec(line);
    if (m)
      for (const d of clean(m[1]).split(/\s*,\s*/))
        if (d)
          out.diagnoses.push({
            coding: { display: cap(d) },
            confidence: CONF.narrative,
            source: src(line),
          });
    m = /^Comment:.*\b(pre-?diabetes)\b/i.exec(line);
    if (m)
      out.diagnoses.push({
        coding: { display: "Pre-diabetes" },
        confidence: CONF.inferred,
        source: src(line),
      });

    // ---- recommendations: the document's own advice, quoted
    m = /^(Comment|Reason for referral|Plan|Recommendations?|Urgency):\s*(.*)$/i.exec(line);
    if (m) {
      const para = [{ text: m[2], line }];
      for (let j = idx + 1; j < lines.length && lines[j].trim(); j++)
        para.push({ text: lines[j].trim(), line: lines[j].trim() });
      const label = m[1].toLowerCase();
      if (label === "urgency") {
        out.recommendations.push({
          text: `Urgency: ${clean(m[2])}`,
          confidence: CONF.labelled,
          source: src(line),
        });
      } else {
        const joined = para.map((p) => p.text).join(" ");
        for (const sentence of joined.split(/(?<=\.)\s+/)) {
          if (!/\b(suggest|recommend|advise|please|repeat|follow[- ]?up|refer)\w*/i.test(sentence))
            continue;
          // cite the line the sentence starts on, so the snippet is an exact line of the document
          const start = sentence.slice(0, 18);
          const where = para.find((p) => p.text.includes(start)) ?? para[0];
          out.recommendations.push({
            text: cap(clean(sentence)) + ".",
            confidence: CONF.narrative,
            source: src(where.line),
          });
        }
      }
    }
  });

  // ---- de-duplicate and keep the first sighting of repeated items within one document
  const uniq = <T>(items: T[], key: (t: T) => string) => {
    const seen = new Set<string>();
    return items.filter((i) => !seen.has(key(i)) && !!seen.add(key(i)));
  };
  const medications = uniq(out.medications, (x) => `${x.name}|${x.dose ?? ""}`.toLowerCase());
  const allergies = uniq(out.allergies, (x) => x.substance.toLowerCase());
  const diagnoses = uniq(out.diagnoses, (x) => (x.coding.display ?? "").toLowerCase());
  const recommendations = uniq(out.recommendations, (x) => x.text.toLowerCase());
  const hints = uniq(out.demographicsHints, (x) => x.field);

  // ---- what is missing from THIS document
  const missing: string[] = [];
  const hintOf = (f: string) => hints.find((h) => h.field === f)?.value;
  if (!hintOf("Date of birth")) missing.push("Date of birth not found in this document");
  if (kind === "Lab report" && !hintOf("Collection date"))
    missing.push("Collection date not found");
  if (kind === "Referral letter" && !recommendations.some((r) => /^urgency/i.test(r.text)))
    missing.push("Referral urgency not stated");
  const nothing =
    !medications.length &&
    !allergies.length &&
    !diagnoses.length &&
    !out.vitals.length &&
    !out.labResults.length;
  if (nothing) missing.push("No clinical details could be extracted from this document");

  // ---- does it belong to this patient?
  const docName = hintOf("Name");
  if (ctx.patient && docName) {
    const given = ctx.patient.givenNames.map((g) => g.toLowerCase());
    const name = docName.toLowerCase();
    if (!name.includes(ctx.patient.family.toLowerCase()) || !given.some((g) => name.includes(g)))
      missing.push(
        `Name on the document ("${docName}") does not match this patient. Verify identity before relying on it`,
      );
  }
  const docDob = hintOf("Date of birth");
  if (ctx.patient?.birthDate && docDob && docDob !== ctx.patient.birthDate)
    missing.push(`Date of birth on the document (${docDob}) does not match the patient record`);

  // ---- one plain sentence
  const abnormal = out.labResults.filter((l) => l.flag !== "normal").length;
  const summary =
    kind === "Lab report"
      ? `Lab report with ${out.labResults.length} results${abnormal ? `, ${abnormal} outside the reference range` : ""}.`
      : kind === "Referral letter"
        ? `Referral letter${recommendations[0] ? `: ${recommendations[0].text.replace(/\.$/, "")}` : ""}.`
        : kind === "Medication list"
          ? `Medication list with ${medications.length} current medicine${medications.length === 1 ? "" : "s"} and ${allergies.length} listed allerg${allergies.length === 1 ? "y" : "ies"}.`
          : nothing
            ? `${kind} with no clinical details the demo AI could read.`
            : `${kind} with ${medications.length + allergies.length + diagnoses.length + out.labResults.length + out.vitals.length} extracted items.`;

  return ExtractionResultSchema.parse({
    documentId: ctx.documentId,
    generatedAt: ctx.now,
    documentKind: kind,
    summary,
    demographicsHints: hints,
    medications,
    allergies,
    diagnoses,
    vitals: out.vitals,
    labResults: out.labResults,
    recommendations,
    missingInformation: missing,
  });
}
