import { describe, expect, it } from "vitest";
import { splitAtSnippet } from "./highlight";

const text = "Line one\nGlucose (fasting)   118 mg/dL   HIGH\nLine three";

describe("splitAtSnippet", () => {
  it("finds an exact snippet", () => {
    expect(splitAtSnippet(text, "Line one")).toEqual({
      before: "",
      match: "Line one",
      after: "\nGlucose (fasting)   118 mg/dL   HIGH\nLine three",
    });
  });
  it("ignores case and differences in spacing or line breaks", () => {
    const h = splitAtSnippet(text, "glucose (fasting) 118 mg/dL HIGH")!;
    expect(h.match).toBe("Glucose (fasting)   118 mg/dL   HIGH");
    expect(h.before).toBe("Line one\n");
  });
  it("returns null when it is not in the text, or the snippet is empty", () => {
    expect(splitAtSnippet(text, "not there")).toBeNull();
    expect(splitAtSnippet(text, "  ")).toBeNull();
  });
});
