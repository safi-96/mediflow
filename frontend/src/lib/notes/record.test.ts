import { describe, expect, it } from "vitest";
import type { ClinicalNote } from "@/types";
import { draftNotes, isOfficial, officialNotes, splitCitations } from "./record";

const note = (id: string, encounterId: string, version: number, status: ClinicalNote["status"]) =>
  ({
    id,
    encounterId,
    version,
    status,
    createdAt: `2026-01-0${version}`,
    updatedAt: `2026-01-0${version}`,
  }) as ClinicalNote;

describe("official record", () => {
  const all = [
    note("a1", "e1", 1, "approved"),
    note("a2", "e1", 2, "approved"),
    note("a3", "e1", 3, "provider_edited"),
    note("b1", "e2", 1, "ai_draft"),
    note("c1", "e3", 1, "approved"),
  ];
  it("only approved notes are official", () => {
    expect(all.filter(isOfficial).map((n) => n.id)).toEqual(["a1", "a2", "c1"]);
  });
  it("shows the newest approved version of each encounter, never an unapproved one", () => {
    expect(
      officialNotes(all)
        .map((n) => n.id)
        .sort(),
    ).toEqual(["a2", "c1"]);
  });
  it("lists drafts separately", () => {
    expect(
      draftNotes(all)
        .map((n) => n.id)
        .sort(),
    ).toEqual(["a3", "b1"]);
  });
});

describe("splitCitations", () => {
  it("turns [n] markers into citation pieces", () => {
    expect(splitCitations("BP high [1][2]. Next [10]")).toEqual([
      { text: "BP high " },
      { cite: 1 },
      { cite: 2 },
      { text: ". Next " },
      { cite: 10 },
    ]);
    expect(splitCitations("no marks")).toEqual([{ text: "no marks" }]);
    expect(splitCitations("array[idx]")).toEqual([{ text: "array[idx]" }]);
  });
});
