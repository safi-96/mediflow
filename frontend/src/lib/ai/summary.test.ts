import { describe, expect, it } from "vitest";
import type { ExtractionResult, IntakeForm } from "@/types";
import { extractFromText } from "./extract";
import { buildPatientSummary } from "./summary";

const NOW = "2026-03-04T12:00:00.000Z";
const ex = (id: string, text: string) =>
  extractFromText(text, { documentId: id, documentType: "other", now: NOW });

const lab = (hba1c: string) =>
  `LABORATORY REPORT\nPatient: Jordan Ellis DOB: 1988-04-12\nCollected: 2026-01-01\n\nHemoglobin A1c   ${hba1c} %   4.0 - 5.6 %   HIGH\n`;
const meds = (dose: string) =>
  `CURRENT MEDICATION LIST\nPatient: Jordan Ellis DOB: 1988-04-12\n\n1. Metformin ${dose} tablet - 1 tablet by mouth twice daily\n`;

function intake(med: { name: string; dose?: string; frequency?: string }): IntakeForm {
  return {
    id: "int_1",
    patientId: "pat_01",
    status: "submitted",
    updatedAt: NOW,
    data: {
      chiefComplaint: "Cough",
      symptoms: { description: "dry", onset: "2 weeks" },
      medications: [med],
      allergies: [],
      noMedications: false,
      noKnownAllergies: true,
      history: {},
      social: {},
    },
  } as unknown as IntakeForm;
}

describe("buildPatientSummary", () => {
  it("keeps two different lab values for the same test instead of dropping one", () => {
    const s = buildPatientSummary({
      extractions: [ex("d1", lab("6.4")), ex("d2", lab("7.1"))] as ExtractionResult[],
    });
    const rows = s.labs.filter((l) => l.label === "Hemoglobin A1c");
    expect(rows.map((r) => r.value).sort()).toEqual(["6.4", "7.1"]);
  });

  it("merges identical values from two documents into one row with two sources", () => {
    const s = buildPatientSummary({ extractions: [ex("d1", lab("6.4")), ex("d2", lab("6.4"))] });
    const rows = s.labs.filter((l) => l.label === "Hemoglobin A1c");
    expect(rows).toHaveLength(1);
    expect(rows[0].sources).toHaveLength(2);
  });

  it("flags a dose that differs between the intake form and a document", () => {
    const s = buildPatientSummary({
      extractions: [ex("d1", meds("500 mg"))],
      intake: intake({ name: "Metformin", dose: "1000 mg", frequency: "daily" }),
    });
    const m = s.medications.find((x) => x.label === "Metformin")!;
    expect(m.origins.sort()).toEqual(["document", "intake"]);
    expect(m.flags.some((f) => /Dose differs/.test(f))).toBe(true);
  });

  it("does not flag the same dose worded differently", () => {
    const s = buildPatientSummary({
      extractions: [ex("d1", meds("500 mg"))],
      intake: intake({ name: "Metformin", dose: "500mg", frequency: "twice a day" }),
    });
    expect(s.medications.find((x) => x.label === "Metformin")!.flags).toEqual([]);
  });
});
