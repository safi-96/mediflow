import { intakeLines } from "@/lib/intake/text";
import type { ExtractionResult, IntakeForm, SourceRef } from "@/types";

export type Origin = "document" | "intake";

export interface MergedItem {
  key: string;
  label: string;
  detail?: string;
  /** Best extraction confidence (0..1). Undefined when the item only comes from the patient's intake. */
  confidence?: number;
  sources: SourceRef[];
  origins: Origin[];
  /** Short warnings for the provider, e.g. "Not on intake form". */
  flags: string[];
}

export interface MergedLab extends MergedItem {
  value: string;
  unit?: string;
  flag?: string;
  referenceRange?: string;
}

export interface PatientSummary {
  medications: MergedItem[];
  allergies: MergedItem[];
  diagnoses: MergedItem[];
  vitals: MergedItem[];
  labs: MergedLab[];
  recommendations: MergedItem[];
  identity: MergedItem[];
  /** Things the provider still needs to find out or confirm. */
  missing: string[];
  documentCount: number;
  intakeSubmitted: boolean;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const sameRef = (a: SourceRef, b: SourceRef) =>
  a.documentId === b.documentId && a.snippet === b.snippet;

const DOSE_RE = /\d[\d.,]*\s*(?:mg|mcg|g|IU|ml|units?)\b/i;
const doseOf = (s?: string) =>
  DOSE_RE.exec(s ?? "")?.[0]
    .replace(/\s+/g, "")
    .toLowerCase();

class Bucket<T extends MergedItem> {
  items = new Map<string, T>();
  /** `detail` is compared with the first sighting: a different dose is flagged instead of dropped. */
  add(
    key: string,
    make: () => T,
    origin: Origin,
    ref: SourceRef,
    confidence?: number,
    detail?: string,
  ) {
    let it = this.items.get(key);
    if (!it) {
      it = make();
      this.items.set(key, it);
    } else if (detail) {
      const a = doseOf(it.detail);
      const b = doseOf(detail);
      const flag = `Dose differs: ${detail}`;
      if (a && b && a !== b && !it.flags.includes(flag)) it.flags.push(flag);
    }
    if (!it.origins.includes(origin)) it.origins.push(origin);
    if (!it.sources.some((s) => sameRef(s, ref))) it.sources.push(ref);
    if (confidence !== undefined) it.confidence = Math.max(it.confidence ?? 0, confidence);
    return it;
  }
  list = () => [...this.items.values()];
}

const item = (label: string, detail?: string) => ({
  key: norm(label),
  label,
  ...(detail ? { detail } : {}),
  sources: [] as SourceRef[],
  origins: [] as Origin[],
  flags: [] as string[],
});

/**
 * Merge everything the mock AI read from the patient's documents, plus what the patient wrote on the
 * intake form, into one list per topic. The same medicine in two documents becomes one row with two
 * sources, and the cross-checks (documents vs intake) become "missing information".
 */
export function buildPatientSummary(input: {
  extractions: ExtractionResult[];
  intake?: IntakeForm | null;
  /** documentId -> file name, for readable messages. */
  fileNames?: Record<string, string>;
}): PatientSummary {
  const { extractions, intake } = input;
  const meds = new Bucket<MergedItem>();
  const allergies = new Bucket<MergedItem>();
  const dx = new Bucket<MergedItem>();
  const vitals = new Bucket<MergedItem>();
  const labs = new Bucket<MergedLab>();
  const recs = new Bucket<MergedItem>();
  const identity = new Bucket<MergedItem>();
  const missing: string[] = [];
  const kindOf = (e: ExtractionResult) => e.documentKind;

  for (const e of extractions) {
    for (const m of e.medications)
      meds.add(
        norm(m.name),
        () => item(m.name, [m.dose, m.frequency].filter(Boolean).join(" · ")),
        "document",
        m.source,
        m.confidence,
        [m.dose, m.frequency].filter(Boolean).join(" · "),
      );
    for (const a of e.allergies)
      allergies.add(
        norm(a.substance),
        () => item(a.substance, a.reaction),
        "document",
        a.source,
        a.confidence,
      );
    for (const d of e.diagnoses) {
      const name = d.coding.display ?? d.coding.code ?? "Condition";
      dx.add(norm(name), () => item(name), "document", d.source, d.confidence);
    }
    for (const v of e.vitals)
      vitals.add(
        norm(`${v.name}${v.value}${v.unit}`),
        () => item(v.name, `${v.value} ${v.unit}`),
        "document",
        v.source,
        v.confidence,
      );
    for (const l of e.labResults)
      labs.add(
        norm(`${l.name}${l.value}${l.unit ?? ""}`),
        () => ({
          ...item(l.name, `${l.value}${l.unit ? ` ${l.unit}` : ""}`),
          value: l.value,
          unit: l.unit,
          flag: l.flag,
          referenceRange: l.referenceRange,
        }),
        "document",
        l.source,
        l.confidence,
      );
    for (const r of e.recommendations)
      recs.add(norm(r.text), () => item(r.text), "document", r.source, r.confidence);
    for (const h of e.demographicsHints)
      identity.add(
        norm(`${h.field}${h.value}`),
        () => item(h.field, h.value),
        "document",
        h.source,
        h.confidence,
      );
    for (const m of e.missingInformation)
      missing.push(
        `${m} (${kindOf(e)}${input.fileNames?.[e.documentId] ? `: ${input.fileNames[e.documentId]}` : ""})`,
      );
  }

  // ---- patient-reported items from a submitted intake form
  const submitted = intake?.status === "submitted" ? intake : null;
  if (submitted) {
    const d = submitted.data;
    const lines = intakeLines(d);
    const ref = (key: string): SourceRef => ({
      documentId: submitted.id,
      kind: "intake",
      snippet: lines.find((l) => l.key === key)?.text ?? "",
      label: "Intake form",
    });
    d.medications.forEach((m, i) =>
      meds.add(
        norm(m.name),
        () => item(m.name, [m.dose, m.frequency].filter(Boolean).join(" · ")),
        "intake",
        ref(`med-${i}`),
        undefined,
        [m.dose, m.frequency].filter(Boolean).join(" · "),
      ),
    );
    d.allergies.forEach((a, i) =>
      allergies.add(
        norm(a.substance),
        () => item(a.substance, [a.reaction, a.severity].filter(Boolean).join(", ")),
        "intake",
        ref(`allergy-${i}`),
      ),
    );

    // cross-checks: documents vs what the patient told us
    const takes = (name: string) => d.medications.some((m) => norm(m.name) === norm(name));
    for (const m of meds
      .list()
      .filter((x) => x.origins.includes("document") && !x.origins.includes("intake"))) {
      if (d.noMedications)
        missing.push(
          `Intake says no medications, but documents list ${m.label}. Confirm with the patient`,
        );
      else {
        m.flags.push("Not on intake form");
        if (!takes(m.label))
          missing.push(
            `Confirm whether the patient takes ${m.label} (in documents, not on intake form)`,
          );
      }
    }
    for (const a of allergies
      .list()
      .filter((x) => x.origins.includes("document") && !x.origins.includes("intake"))) {
      a.flags.push("Not on intake form");
      missing.push(
        d.noKnownAllergies
          ? `Intake says no known allergies, but documents list ${a.label}. Confirm with the patient`
          : `Confirm allergy to ${a.label} (in documents, not on intake form)`,
      );
    }
    if (d.chiefComplaint && !d.symptoms.onset)
      missing.push("Symptom onset not given on the intake form");
  } else {
    missing.push("No submitted intake form for this patient");
  }

  if (!allergies.list().length && !submitted?.data.noKnownAllergies)
    missing.push("Allergy status is not documented anywhere");
  if (!vitals.list().length)
    missing.push("No vital signs in the documents. Record vitals at the visit");

  return {
    medications: meds.list(),
    allergies: allergies.list(),
    diagnoses: dx.list(),
    vitals: vitals.list(),
    labs: labs.list(),
    recommendations: recs.list(),
    identity: identity.list(),
    missing: [...new Set(missing)],
    documentCount: extractions.length,
    intakeSubmitted: !!submitted,
  };
}

/** High / Medium / Low, shared by every confidence indicator. */
export function confidenceLevel(c: number): "high" | "medium" | "low" {
  return c >= 0.9 ? "high" : c >= 0.75 ? "medium" : "low";
}
