import type { DocumentType } from "@/types";
import raw from "./sampleText.json";

export interface SampleDocument {
  id: string;
  title: string;
  blurb: string;
  type: DocumentType;
  fileName: string;
  format: "pdf" | "txt";
  /** Same text as the downloadable file, handed to the mock AI as `extractedText`. */
  text: string;
  /** Where the downloadable file is served from. */
  url: string;
}

/** The 3 SYNTHETIC documents in /public/samples (rebuilt by scripts/generate-samples.mjs). */
export const SAMPLE_DOCUMENTS: SampleDocument[] = (
  raw as Array<Omit<SampleDocument, "text" | "url"> & { lines: string[] }>
).map(({ lines, ...s }) => ({
  ...s,
  text: lines.join("\n"),
  url: `/samples/${s.fileName}`,
}));

/** Fetches a sample as a real File so it goes through the exact same upload path as the user's own files. */
export async function fetchSampleFile(sample: SampleDocument): Promise<File> {
  const res = await fetch(sample.url);
  if (!res.ok) throw new Error("We couldn't load that sample. Please try again.");
  const blob = await res.blob();
  return new File([blob], sample.fileName, {
    type: sample.format === "pdf" ? "application/pdf" : "text/plain",
  });
}
