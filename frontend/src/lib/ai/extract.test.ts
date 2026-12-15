import { describe, expect, it } from "vitest";
import { SAMPLE_DOCUMENTS } from "@/lib/documents/samples";
import { extractFromText } from "./extract";

const NOW = "2026-03-04T12:00:00.000Z";
const patient = { givenNames: ["Jordan"], family: "Ellis", birthDate: "1988-04-12" };
const run = (id: string, over: Partial<Parameters<typeof extractFromText>[1]> = {}) => {
  const s = SAMPLE_DOCUMENTS.find((d) => d.id === id)!;
  return {
    s,
    r: extractFromText(s.text, {
      documentId: `doc_${id}`,
      documentType: s.type,
      patient,
      now: NOW,
      ...over,
    }),
  };
};

describe("mock AI extraction: lab report", () => {
  const { s, r } = run("lab-report");
  it("recognises the document and reads every table row", () => {
    expect(r.documentKind).toBe("Lab report");
    expect(r.isDraft).toBe(true);
    expect(r.labResults).toHaveLength(10);
    expect(r.labResults.find((l) => l.name === "Hemoglobin A1c")).toMatchObject({
      value: "6.4",
      unit: "%",
      flag: "high",
      referenceRange: "4.0 - 5.6 %",
    });
    expect(r.labResults.find((l) => l.name === "eGFR")).toMatchObject({
      value: "96",
      flag: "normal",
    });
    expect(r.labResults.find((l) => l.name === "Sodium")).toMatchObject({
      value: "139",
      unit: "mmol/L",
    });
    expect(r.labResults.filter((l) => l.flag === "high").map((l) => l.name)).toEqual([
      "Glucose (fasting)",
      "Hemoglobin A1c",
      "Total cholesterol",
      "LDL cholesterol",
    ]);
    expect(r.summary).toBe("Lab report with 10 results, 4 outside the reference range.");
  });
  it("quotes the document's own advice and infers pre-diabetes with lower confidence", () => {
    expect(r.recommendations.map((x) => x.text)).toContain(
      "Suggest lifestyle review and repeat panel in 3 months.",
    );
    const dx = r.diagnoses.find((d) => d.coding.display === "Pre-diabetes")!;
    expect(dx.confidence).toBeLessThan(0.8);
  });
  it("every item cites a snippet that really is in the document", () => {
    const items = [...r.labResults, ...r.diagnoses, ...r.recommendations, ...r.demographicsHints];
    for (const i of items) {
      expect(i.source.documentId).toBe("doc_lab-report");
      expect(i.source.page).toBe(1);
      expect(s.text).toContain(i.source.snippet);
      expect(i.confidence).toBeGreaterThan(0);
      expect(i.confidence).toBeLessThanOrEqual(1);
    }
  });
  it("finds identity hints and no mismatch for the right patient", () => {
    expect(r.demographicsHints.map((h) => [h.field, h.value])).toEqual(
      expect.arrayContaining([
        ["Name", "Jordan Ellis"],
        ["Date of birth", "1988-04-12"],
        ["Collection date", "2026-02-18"],
      ]),
    );
    expect(r.missingInformation).toEqual([]);
  });
});

describe("mock AI extraction: referral letter", () => {
  const { s, r } = run("referral-letter");
  it("reads medications, allergies, history, vitals and the referral advice", () => {
    expect(r.documentKind).toBe("Referral letter");
    expect(r.medications.map((m) => m.name)).toEqual(["Atorvastatin", "Albuterol"]);
    expect(r.medications[0]).toMatchObject({ dose: "20 mg", frequency: "nightly" });
    expect(r.medications[1].frequency).toBe("as needed");
    expect(r.allergies).toEqual([
      expect.objectContaining({ substance: "Penicillin", reaction: "rash" }),
    ]);
    expect(r.diagnoses.map((d) => d.coding.display)).toEqual([
      "Pre-diabetes",
      "Raised LDL cholesterol",
      "Mild seasonal asthma",
    ]);
    expect(r.vitals.map((v) => [v.name, v.value])).toEqual([
      ["Systolic blood pressure", 128],
      ["Diastolic blood pressure", 82],
    ]);
    expect(r.recommendations.some((x) => /stress testing/.test(x.text))).toBe(true);
    expect(r.recommendations.some((x) => x.text === "Urgency: routine (within 4 weeks)")).toBe(
      true,
    );
    expect(r.missingInformation).toEqual([]);
  });
  it("narrative facts are less certain than table rows", () => {
    expect(r.medications[0].confidence).toBeLessThan(0.9);
    expect(r.vitals[0].confidence).toBeLessThan(0.9);
    for (const i of [...r.medications, ...r.allergies, ...r.vitals, ...r.recommendations])
      expect(s.text).toContain(i.source.snippet);
  });
});

describe("mock AI extraction: medication list", () => {
  const { r } = run("medication-list");
  it("reads 4 medicines (not the stopped one) and the allergy bullets", () => {
    expect(r.documentKind).toBe("Medication list");
    expect(r.medications.map((m) => m.name)).toEqual([
      "Atorvastatin",
      "Albuterol",
      "Metformin",
      "Vitamin D3",
    ]);
    expect(r.medications[2]).toMatchObject({
      dose: "500 mg",
      frequency: "1 tablet by mouth twice daily with meals",
      confidence: 0.95,
    });
    expect(r.allergies.map((a) => a.substance)).toEqual(["Penicillin", "Latex"]);
    expect(r.allergies[0].reaction).toBe("rash (moderate)");
    expect(r.summary).toBe("Medication list with 4 current medicines and 2 listed allergies.");
  });
});

describe("mock AI extraction: safety and determinism", () => {
  it("is deterministic", () => {
    expect(run("lab-report").r).toEqual(run("lab-report").r);
  });
  it("flags a document that belongs to someone else", () => {
    const { r } = run("lab-report", {
      patient: { givenNames: ["Priya"], family: "Nair", birthDate: "1975-09-30" },
    });
    expect(r.missingInformation.join(" ")).toMatch(/does not match this patient/);
    expect(r.missingInformation.join(" ")).toMatch(/Date of birth on the document \(1988-04-12\)/);
  });
  it("says so when nothing can be read", () => {
    const r = extractFromText("hello world", { documentId: "d", documentType: "other", now: NOW });
    expect(r.documentKind).toBe("Document");
    expect(r.missingInformation).toContain(
      "No clinical details could be extracted from this document",
    );
    expect(r.medications).toEqual([]);
  });
  it("reads a plain-text file of the user's own", () => {
    const r = extractFromText(
      "Patient: Sam Lee   DOB: 1990-01-02\nMedications: ibuprofen 400 mg twice daily\nAllergies: latex (rash)\nTemperature: 38.2 C",
      { documentId: "d", documentType: "other", now: NOW },
    );
    expect(r.medications[0]).toMatchObject({
      name: "Ibuprofen",
      dose: "400 mg",
      frequency: "twice daily",
    });
    expect(r.allergies[0]).toMatchObject({ substance: "Latex", reaction: "rash" });
    expect(r.vitals[0]).toMatchObject({ name: "Temperature", value: 38.2, unit: "°C" });
  });
});

describe("mock AI extraction: repeated medicines", () => {
  it("keeps the same medicine listed at two different doses", () => {
    const text =
      "CURRENT MEDICATION LIST\n\n1. Metformin 500 mg tablet - 1 tablet by mouth daily\n2. Metformin 1000 mg tablet - 1 tablet by mouth at night\n";
    const r = extractFromText(text, { documentId: "d", documentType: "prescription", now: NOW });
    expect(r.medications.map((m) => m.dose)).toEqual(["500 mg", "1000 mg"]);
  });
});
