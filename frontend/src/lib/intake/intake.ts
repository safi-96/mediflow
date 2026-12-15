import {
  IntakeDataSchema,
  type AlcoholUse,
  type IntakeData,
  type IntakeForm,
  type SmokingStatus,
} from "@/types";

/** A blank form. Parsing `{}` gives every default, so this stays in step with the schema. */
export const emptyIntake = (): IntakeData => IntakeDataSchema.parse({});

export const SMOKING_LABELS: Record<SmokingStatus, string> = {
  never: "Never smoked",
  former: "Former smoker",
  current: "Current smoker",
};
export const ALCOHOL_LABELS: Record<AlcoholUse, string> = {
  none: "None",
  occasional: "Occasional (a few drinks a month)",
  moderate: "Moderate (a few drinks a week)",
  heavy: "Heavy (most days)",
};

export const SEVERITY_SCALE_HINTS: Record<number, string> = {
  0: "None",
  3: "Mild",
  5: "Moderate",
  7: "Severe",
  10: "Worst imaginable",
};

const isBlank = (v: string) => v.trim() === "";
const medBlank = (m: IntakeData["medications"][number]) =>
  isBlank(m.name) && isBlank(m.dose) && isBlank(m.frequency);
const allergyBlank = (a: IntakeData["allergies"][number]) =>
  isBlank(a.substance) && isBlank(a.reaction) && !a.severity;

/** Trim text, drop empty rows, and drop rows that contradict a "none" checkbox. */
export function normalizeIntake(data: IntakeData): IntakeData {
  const t = (v: string) => v.trim();
  return {
    ...data,
    chiefComplaint: t(data.chiefComplaint),
    symptoms: {
      ...data.symptoms,
      description: t(data.symptoms.description),
      onset: t(data.symptoms.onset),
    },
    noMedications: data.noMedications,
    medications: data.noMedications
      ? []
      : data.medications
          .filter((m) => !medBlank(m))
          .map((m) => ({ name: t(m.name), dose: t(m.dose), frequency: t(m.frequency) })),
    noKnownAllergies: data.noKnownAllergies,
    allergies: data.noKnownAllergies
      ? []
      : data.allergies
          .filter((a) => !allergyBlank(a))
          .map((a) => ({
            substance: t(a.substance),
            reaction: t(a.reaction),
            ...(a.severity ? { severity: a.severity } : {}),
          })),
    history: {
      medical: t(data.history.medical),
      surgical: t(data.history.surgical),
      family: t(data.history.family),
    },
    social: { ...data.social, notes: t(data.social.notes) },
  };
}

export interface IntakeIssue {
  /** Field path (react-hook-form style, e.g. `medications.1.name`) or a group name. */
  path: string;
  message: string;
}

/** Everything that must be true before a form can be submitted (and therefore locked). */
export function validateForSubmit(raw: IntakeData): IntakeIssue[] {
  const d = raw;
  const issues: IntakeIssue[] = [];
  if (d.chiefComplaint.trim().length < 3)
    issues.push({
      path: "chiefComplaint",
      message: "Tell us in a few words why you are coming in",
    });

  if (!d.noMedications) {
    const filled = d.medications.filter((m) => !medBlank(m));
    if (filled.length === 0)
      issues.push({
        path: "medications",
        message: 'Add a medication, or tick "I don\'t take any medications"',
      });
    d.medications.forEach((m, i) => {
      if (!medBlank(m) && isBlank(m.name))
        issues.push({ path: `medications.${i}.name`, message: "Enter the medication name" });
    });
  }

  if (!d.noKnownAllergies) {
    const filled = d.allergies.filter((a) => !allergyBlank(a));
    if (filled.length === 0)
      issues.push({
        path: "allergies",
        message: 'Add an allergy, or tick "I have no known allergies"',
      });
    d.allergies.forEach((a, i) => {
      if (!allergyBlank(a) && isBlank(a.substance))
        issues.push({ path: `allergies.${i}.substance`, message: "What are you allergic to?" });
    });
  }

  if (!d.social.smoking) issues.push({ path: "social.smoking", message: "Choose one" });
  if (!d.social.alcohol) issues.push({ path: "social.alcohol", message: "Choose one" });
  if (!d.consent)
    issues.push({ path: "consent", message: "Please confirm to submit your intake form" });
  return issues;
}

export type IntakeSectionId =
  "reason" | "symptoms" | "medications" | "allergies" | "history" | "social" | "consent";

export const INTAKE_SECTIONS: readonly {
  id: IntakeSectionId;
  label: string;
  optional?: boolean;
}[] = [
  { id: "reason", label: "Reason for visit" },
  { id: "symptoms", label: "Symptoms", optional: true },
  { id: "medications", label: "Medications" },
  { id: "allergies", label: "Allergies" },
  { id: "history", label: "Medical history", optional: true },
  { id: "social", label: "Lifestyle" },
  { id: "consent", label: "Consent" },
];

export function isSectionDone(id: IntakeSectionId, d: IntakeData): boolean {
  switch (id) {
    case "reason":
      return d.chiefComplaint.trim().length >= 3;
    case "symptoms":
      return !!d.symptoms.description.trim() || d.symptoms.severity !== undefined;
    case "medications":
      return d.noMedications || d.medications.some((m) => !isBlank(m.name));
    case "allergies":
      return d.noKnownAllergies || d.allergies.some((a) => !isBlank(a.substance));
    case "history":
      return !!(d.history.medical.trim() || d.history.surgical.trim() || d.history.family.trim());
    case "social":
      return !!d.social.smoking && !!d.social.alcohol;
    case "consent":
      return d.consent;
  }
}

/** Required sections done, out of required total. */
export function intakeProgress(d: IntakeData) {
  const required = INTAKE_SECTIONS.filter((s) => !s.optional);
  const done = required.filter((s) => isSectionDone(s.id, d)).length;
  return { done, total: required.length, percent: Math.round((done / required.length) * 100) };
}

/**
 * Start a new form from the patient's last submitted one: stable facts (medicines, allergies,
 * history, lifestyle) carry over, visit-specific answers and consent do not.
 */
export function prefillFrom(previous: IntakeForm | undefined): IntakeData {
  if (!previous) return emptyIntake();
  const p = previous.data;
  return {
    ...emptyIntake(),
    medications: p.medications,
    noMedications: p.noMedications,
    allergies: p.allergies,
    noKnownAllergies: p.noKnownAllergies,
    history: p.history,
    social: p.social,
  };
}

/** One-line summary used in cards and audit-safe text (never the full clinical content). */
export function intakeHeadline(f: IntakeForm): string {
  return f.data.chiefComplaint || "No reason given";
}
