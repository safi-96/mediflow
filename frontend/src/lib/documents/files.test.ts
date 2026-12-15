import { describe, expect, it } from "vitest";
import {
  dataUrlToBlob,
  fileKind,
  fileProblem,
  formatBytes,
  guessDocumentType,
  mimeOf,
} from "./files";
import { SAMPLE_DOCUMENTS } from "./samples";

const file = (name: string, type: string, size = 100) => ({ name, type, size });

describe("document file rules", () => {
  it("accepts PDF, PNG, JPG and TXT, also by extension when the browser gives no type", () => {
    for (const f of [
      file("a.pdf", "application/pdf"),
      file("a.png", "image/png"),
      file("a.jpg", "image/jpeg"),
      file("a.jpg", "image/jpg"),
      file("a.txt", "text/plain"),
      file("scan.JPEG", ""),
    ])
      expect(fileProblem(f)).toBeNull();
    expect(mimeOf(file("x.jpg", "image/jpg"))).toBe("image/jpeg");
  });

  it("rejects other types, empty files and anything over 10 MB with a friendly message", () => {
    expect(fileProblem(file("a.zip", "application/zip"))).toMatch(/PDF, PNG, JPG and TXT/);
    expect(fileProblem(file("a.exe", ""))).toMatch(/Only PDF/);
    expect(fileProblem(file("a.pdf", "application/pdf", 0))).toMatch(/empty/);
    expect(fileProblem(file("a.pdf", "application/pdf", 10 * 1024 * 1024))).toBeNull();
    expect(fileProblem(file("a.pdf", "application/pdf", 10 * 1024 * 1024 + 1))).toMatch(/10 MB/);
  });

  it("formats sizes and guesses a type from the name", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB");
    expect(guessDocumentType("blood-test-results.pdf")).toBe("lab_report");
    expect(guessDocumentType("Referral to cardiology.pdf")).toBe("referral_letter");
    expect(guessDocumentType("my meds.txt")).toBe("prescription");
    expect(guessDocumentType("insurance card front.jpg")).toBe("insurance_card");
    expect(guessDocumentType("IMG_2041.jpg")).toBe("other");
  });

  it("classifies previewable kinds", () => {
    expect(fileKind("application/pdf")).toBe("pdf");
    expect(fileKind("image/png")).toBe("image");
    expect(fileKind("text/plain")).toBe("text");
    expect(fileKind("application/zip")).toBe("other");
  });

  it("round-trips a data URL", async () => {
    const blob = dataUrlToBlob("data:text/plain;base64,aGk=");
    expect(blob.type).toBe("text/plain");
    expect(await blob.text()).toBe("hi");
  });
});

describe("sample documents", () => {
  it("ships 3 synthetic samples that pass the upload rules", () => {
    expect(SAMPLE_DOCUMENTS).toHaveLength(3);
    for (const s of SAMPLE_DOCUMENTS) {
      expect(s.text).toMatch(/SYNTHETIC/);
      expect(s.url).toBe(`/samples/${s.fileName}`);
      expect(
        fileProblem({
          name: s.fileName,
          type: s.format === "pdf" ? "application/pdf" : "text/plain",
          size: s.text.length,
        }),
      ).toBeNull();
    }
  });
});
