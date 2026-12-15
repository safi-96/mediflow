import { describe, expect, it } from "vitest";
import { diffWords } from "./diff";

const render = (a: string, b: string) =>
  diffWords(a, b)
    .map((p) => (p.type === "same" ? p.text : p.type === "add" ? `{+${p.text}+}` : `[-${p.text}-]`))
    .join("");

describe("diffWords", () => {
  it("returns the text unchanged when nothing differs", () => {
    expect(diffWords("same text", "same text")).toEqual([{ type: "same", text: "same text" }]);
    expect(diffWords("", "")).toEqual([]);
  });
  it("marks replaced, added and removed words", () => {
    expect(render("Start metformin daily", "Start metformin twice daily")).toBe(
      "Start metformin {+twice +}daily",
    );
    expect(render("a b c", "a c")).toBe("a [-b -]c");
    expect(render("take aspirin", "take ibuprofen")).toBe("take [-aspirin-]{+ibuprofen+}");
  });
  it("handles an empty original or edit", () => {
    expect(render("", "new")).toBe("{+new+}");
    expect(render("old", "")).toBe("[-old-]");
  });
  it("keeps line breaks", () => {
    expect(render("one\ntwo", "one\nthree")).toBe("one\n[-two-]{+three+}");
  });
});
