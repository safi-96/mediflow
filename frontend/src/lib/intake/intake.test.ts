import { describe, expect, it } from "vitest";
import type { IntakeForm } from "@/types";
import {
  emptyIntake,
  intakeProgress,
  normalizeIntake,
  prefillFrom,
  validateForSubmit,
} from "./intake";

const complete = () => ({
  ...emptyIntake(),
  chiefComplaint: "Persistent cough",
  noMedications: true,
  noKnownAllergies: true,
  social: { smoking: "never" as const, alcohol: "none" as const, notes: "" },
  consent: true,
});

describe("intake validation", () => {
  it("accepts a complete form", () => {
    expect(validateForSubmit(complete())).toEqual([]);
  });

  it("flags every required gap on an empty form", () => {
    const paths = validateForSubmit(emptyIntake()).map((i) => i.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        "chiefComplaint",
        "medications",
        "allergies",
        "social.smoking",
        "social.alcohol",
        "consent",
      ]),
    );
  });

  it("needs a name on a started medication or allergy row", () => {
    const d = {
      ...complete(),
      noMedications: false,
      medications: [{ name: "", dose: "10mg", frequency: "" }],
      noKnownAllergies: false,
      allergies: [{ substance: "", reaction: "rash", severity: "mild" as const }],
    };
    const paths = validateForSubmit(d).map((i) => i.path);
    expect(paths).toContain("medications.0.name");
    expect(paths).toContain("allergies.0.substance");
  });

  it("does not require a medication list when none is ticked", () => {
    const d = { ...complete(), medications: [{ name: "", dose: "", frequency: "" }] };
    expect(validateForSubmit(d)).toEqual([]);
  });
});

describe("intake helpers", () => {
  it("normalize trims, drops blank rows and clears rows behind a 'none' tick", () => {
    const n = normalizeIntake({
      ...complete(),
      chiefComplaint: "  cough  ",
      noMedications: false,
      medications: [
        { name: " Metformin ", dose: "500mg ", frequency: "" },
        { name: "", dose: "", frequency: "" },
      ],
      noKnownAllergies: true,
      allergies: [{ substance: "Latex", reaction: "", severity: undefined }],
    });
    expect(n.chiefComplaint).toBe("cough");
    expect(n.medications).toEqual([{ name: "Metformin", dose: "500mg", frequency: "" }]);
    expect(n.allergies).toEqual([]);
  });

  it("progress counts only the required sections", () => {
    expect(intakeProgress(emptyIntake()).done).toBe(0);
    expect(intakeProgress(complete())).toMatchObject({ done: 5, total: 5, percent: 100 });
  });

  it("prefill keeps stable facts but not the visit reason or consent", () => {
    const prev = {
      id: "i",
      patientId: "p",
      status: "submitted",
      data: {
        ...complete(),
        noMedications: false,
        medications: [{ name: "Aspirin", dose: "", frequency: "" }],
      },
      createdAt: "",
      updatedAt: "",
    } as IntakeForm;
    const next = prefillFrom(prev);
    expect(next.medications[0].name).toBe("Aspirin");
    expect(next.social.smoking).toBe("never");
    expect(next.chiefComplaint).toBe("");
    expect(next.consent).toBe(false);
    expect(prefillFrom(undefined)).toEqual(emptyIntake());
  });
});
