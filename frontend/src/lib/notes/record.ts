import type { ClinicalNote, NoteStatus } from "@/types";

export const NOTE_STATUS_LABELS: Record<NoteStatus, string> = {
  ai_draft: "AI draft",
  provider_edited: "Edited by provider",
  approved: "Approved",
};

/** Only an approved note is part of the official medical record. Everything else is a draft. */
export const isOfficial = (n: Pick<ClinicalNote, "status">) => n.status === "approved";

/** The current official version of each encounter's note: its newest approved version. */
export function officialNotes(notes: ClinicalNote[]): ClinicalNote[] {
  const best = new Map<string, ClinicalNote>();
  for (const n of notes) {
    if (!isOfficial(n)) continue;
    const cur = best.get(n.encounterId);
    if (!cur || n.version > cur.version) best.set(n.encounterId, n);
  }
  return [...best.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Unapproved notes: AI drafts, edited drafts and amendments waiting for sign-off. */
export const draftNotes = (notes: ClinicalNote[]) =>
  notes.filter((n) => !isOfficial(n)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

/** Splits "text [1] more [2][3]" into text and citation pieces so the UI can render chips. */
export function splitCitations(text: string): Array<{ text: string } | { cite: number }> {
  const out: Array<{ text: string } | { cite: number }> = [];
  let last = 0;
  for (const m of text.matchAll(/\[(\d{1,3})\]/g)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ cite: Number(m[1]) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
