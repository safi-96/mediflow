import { ALCOHOL_LABELS, SMOKING_LABELS } from "@/lib/intake/intake";
import type { IntakeData } from "@/types";

export interface IntakeLine {
  /** Stable key so the note draft can cite one specific answer. */
  key: string;
  text: string;
}

/**
 * The intake answers as plain lines of text. This is what the AI "reads" and what the source
 * viewer shows, so a citation snippet is always an exact line from here.
 */
export function intakeLines(d: IntakeData): IntakeLine[] {
  const out: IntakeLine[] = [];
  const add = (key: string, text: string) => out.push({ key, text });
  if (d.chiefComplaint) add("chief", `Chief complaint: ${d.chiefComplaint}`);
  if (d.symptoms.description) add("symptoms", `Symptoms: ${d.symptoms.description}`);
  if (d.symptoms.onset) add("onset", `Symptom onset: ${d.symptoms.onset}`);
  if (d.symptoms.severity !== undefined)
    add("severity", `Symptom severity: ${d.symptoms.severity}/10`);
  if (d.noMedications) add("meds-none", "Medications: none reported");
  d.medications.forEach((m, i) =>
    add(`med-${i}`, `Medication: ${[m.name, m.dose, m.frequency].filter(Boolean).join(", ")}`),
  );
  if (d.noKnownAllergies) add("allergy-none", "Allergies: no known allergies");
  d.allergies.forEach((a, i) =>
    add(
      `allergy-${i}`,
      `Allergy: ${a.substance}${a.reaction ? ` - ${a.reaction}` : ""}${a.severity ? ` (${a.severity})` : ""}`,
    ),
  );
  if (d.history.medical) add("pmh", `Past medical history: ${d.history.medical}`);
  if (d.history.surgical) add("psh", `Past surgical history: ${d.history.surgical}`);
  if (d.history.family) add("fh", `Family history: ${d.history.family}`);
  if (d.social.smoking) add("smoking", `Smoking: ${SMOKING_LABELS[d.social.smoking]}`);
  if (d.social.alcohol) add("alcohol", `Alcohol: ${ALCOHOL_LABELS[d.social.alcohol]}`);
  if (d.social.notes) add("social-notes", `Lifestyle notes: ${d.social.notes}`);
  return out;
}

export const intakeText = (d: IntakeData) =>
  intakeLines(d)
    .map((l) => l.text)
    .join("\n");
