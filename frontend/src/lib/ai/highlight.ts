export interface Highlight {
  before: string;
  match: string;
  after: string;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Finds a citation snippet inside the source text so the viewer can highlight it. Exact match first,
 * then ignoring case and any difference in spaces or line breaks. Null when it is not there.
 */
export function splitAtSnippet(text: string, snippet: string): Highlight | null {
  const needle = snippet.trim();
  if (!needle) return null;
  let start = text.indexOf(needle);
  let length = needle.length;
  if (start < 0) {
    const re = new RegExp(needle.split(/\s+/).map(escapeRe).join("\\s+"), "i");
    const m = re.exec(text);
    if (!m) return null;
    start = m.index;
    length = m[0].length;
  }
  return {
    before: text.slice(0, start),
    match: text.slice(start, start + length),
    after: text.slice(start + length),
  };
}
