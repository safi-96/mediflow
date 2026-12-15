import { differenceInYears, parseISO } from "date-fns";
import { intakeLines } from "@/lib/intake/text";
import type { IntakeForm, NoteDraft, Patient, SourceRef } from "@/types";
import { buildPatientSummary, type PatientSummary } from "./summary";

const SEX: Record<string, string> = {
  male: "man",
  female: "woman",
  other: "person",
  unknown: "patient",
};

/**
 * MOCK AI SOAP drafter. It only rearranges what is already in the intake form and the extracted
 * documents (nothing is invented) and cites each claim as [n], where n is the position in
 * `sources`. The output is always an `ai_draft` that a provider has to review and approve.
 */
export function buildNoteDraft(input: {
  patient: Patient;
  appointmentId?: string;
  appointmentReason?: string;
  summary: PatientSummary;
  intake?: IntakeForm | null;
  /** Extraction documents, for the "outside records" line. */
  documents?: { documentId: string; kind: string; summary: string; source?: SourceRef }[];
  now: string;
}): NoteDraft {
  const { patient, summary, now } = input;
  const intake = input.intake?.status === "submitted" ? input.intake : null;
  const sources: SourceRef[] = [];
  const cite = (...refs: (SourceRef | undefined)[]) => {
    const marks = refs
      .filter((r): r is SourceRef => !!r && !!r.snippet)
      .slice(0, 2)
      .map((r) => {
        let i = sources.findIndex((s) => s.documentId === r.documentId && s.snippet === r.snippet);
        if (i < 0) i = sources.push(r) - 1;
        return `[${i + 1}]`;
      });
    return marks.length ? ` ${marks.join("")}` : "";
  };

  // ---- the intake's own lines, as citable sources
  const lines = intake ? intakeLines(intake.data) : [];
  const line = (key: string): SourceRef | undefined => {
    const l = lines.find((x) => x.key === key);
    return l && intake
      ? { documentId: intake.id, kind: "intake", snippet: l.text, label: "Intake form" }
      : undefined;
  };

  // ---------------------------------------------------------------- Subjective
  const age = patient.birthDate
    ? differenceInYears(parseISO(now), parseISO(patient.birthDate))
    : null;
  const who = `${age !== null ? `${age}-year-old ` : ""}${SEX[patient.gender] ?? "patient"}`;
  const s: string[] = [];
  if (intake?.data.chiefComplaint)
    s.push(
      `${who} presenting with ${intake.data.chiefComplaint.replace(/\.$/, "")}.${cite(line("chief"))}`,
    );
  else if (input.appointmentReason)
    s.push(
      `${who} booked for: ${input.appointmentReason.replace(/\.$/, "")}. (From the appointment; no intake form yet.)`,
    );
  else s.push(`${who}. Reason for visit not recorded.`);
  if (intake) {
    const d = intake.data;
    if (d.symptoms.description)
      s.push(`Symptoms: ${d.symptoms.description}${cite(line("symptoms"))}`);
    if (d.symptoms.onset) s.push(`Onset: ${d.symptoms.onset}.${cite(line("onset"))}`);
    if (d.symptoms.severity !== undefined)
      s.push(`Severity reported as ${d.symptoms.severity}/10.${cite(line("severity"))}`);
    if (d.noMedications) s.push(`Patient reports taking no medications.${cite(line("meds-none"))}`);
    else if (d.medications.length)
      s.push(
        `Patient-reported medications: ${d.medications
          .map(
            (m, i) =>
              `${[m.name, m.dose, m.frequency].filter(Boolean).join(" ")}${cite(line(`med-${i}`))}`,
          )
          .join("; ")}.`,
      );
    if (d.noKnownAllergies)
      s.push(`Patient reports no known allergies.${cite(line("allergy-none"))}`);
    else if (d.allergies.length)
      s.push(
        `Patient-reported allergies: ${d.allergies
          .map((a, i) => {
            const extra = [a.reaction, a.severity].filter(Boolean).join(", ");
            return `${a.substance}${extra ? ` (${extra})` : ""}${cite(line(`allergy-${i}`))}`;
          })
          .join("; ")}.`,
      );
    if (d.history.medical) s.push(`Past medical history: ${d.history.medical}${cite(line("pmh"))}`);
    if (d.history.surgical)
      s.push(`Past surgical history: ${d.history.surgical}${cite(line("psh"))}`);
    if (d.history.family) s.push(`Family history: ${d.history.family}${cite(line("fh"))}`);
    const soc = [
      d.social.smoking && `smoking: ${d.social.smoking}`,
      d.social.alcohol && `alcohol: ${d.social.alcohol}`,
    ].filter(Boolean);
    if (soc.length) s.push(`Social: ${soc.join(", ")}.${cite(line("smoking"), line("alcohol"))}`);
  } else s.push("No submitted intake form is available.");
  for (const doc of input.documents ?? [])
    s.push(`Outside record (${doc.kind}): ${doc.summary}${cite(doc.source)}`);

  // ---------------------------------------------------------------- Objective
  const o: string[] = [];
  if (summary.vitals.length)
    o.push(
      `Vitals from documents: ${summary.vitals.map((v) => `${v.label} ${v.detail}${cite(v.sources[0])}`).join("; ")}.`,
    );
  const abnormal = summary.labs.filter((l) => l.flag && l.flag !== "normal");
  const normal = summary.labs.length - abnormal.length;
  if (abnormal.length) {
    o.push("Abnormal results:");
    for (const l of abnormal)
      o.push(
        `- ${l.label} ${l.detail} (${l.flag}${l.referenceRange ? `; reference ${l.referenceRange}` : ""})${cite(l.sources[0])}`,
      );
  }
  if (summary.labs.length && normal > 0)
    o.push(`${normal} other result${normal === 1 ? " is" : "s are"} within the reference range.`);
  if (!o.length)
    o.push("No examination findings, vitals or results are available in the documents on file.");

  // ---------------------------------------------------------------- Assessment
  const a: string[] = [];
  if (summary.diagnoses.length) {
    a.push("Conditions mentioned in the records (for provider review, not a diagnosis):");
    summary.diagnoses.forEach((d, i) => a.push(`${i + 1}. ${d.label}${cite(d.sources[0])}`));
  } else
    a.push(
      "No diagnoses were found in the documents on file. Assessment to be completed by the provider.",
    );

  // ---------------------------------------------------------------- Plan
  const p: string[] = [];
  if (summary.recommendations.length) {
    p.push("Advice taken from the documents (confirm or edit):");
    for (const r of summary.recommendations) p.push(`- ${r.label}${cite(r.sources[0])}`);
  }
  const recon = [...summary.medications, ...summary.allergies].filter((x) =>
    x.flags.includes("Not on intake form"),
  );
  if (recon.length)
    p.push(
      `Reconcile with the patient: ${recon.map((x) => `${x.label}${cite(x.sources[0])}`).join(", ")} (in documents, not on the intake form).`,
    );
  if (!p.length)
    p.push("No plan items were found in the documents. Plan to be completed by the provider.");

  return {
    patientId: patient.id,
    ...(input.appointmentId ? { appointmentId: input.appointmentId } : {}),
    generatedAt: now,
    subjective: s.join("\n"),
    objective: o.join("\n"),
    assessment: a.join("\n"),
    plan: p.join("\n"),
    missingInformation: summary.missing,
    sources,
    status: "ai_draft",
  };
}

export { buildPatientSummary };
