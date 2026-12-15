export interface DiffPart {
  type: "same" | "add" | "del";
  text: string;
}

const MAX_CELLS = 4_000_000;

/**
 * Word-level diff (longest common subsequence). `del` = in the original AI draft but removed,
 * `add` = written by the provider. Whitespace is kept so the result can be rendered as-is.
 */
export function diffWords(original: string, edited: string): DiffPart[] {
  if (original === edited) return original ? [{ type: "same", text: original }] : [];
  const a = original.split(/(\s+)/).filter((t) => t !== "");
  const b = edited.split(/(\s+)/).filter((t) => t !== "");
  if (a.length * b.length > MAX_CELLS)
    return [
      ...(original ? [{ type: "del" as const, text: original }] : []),
      ...(edited ? [{ type: "add" as const, text: edited }] : []),
    ];
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const parts: DiffPart[] = [];
  const push = (type: DiffPart["type"], text: string) => {
    const last = parts[parts.length - 1];
    if (last?.type === type) last.text += text;
    else parts.push({ type, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push("same", a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push("del", a[i++]);
    else push("add", b[j++]);
  }
  while (i < n) push("del", a[i++]);
  while (j < m) push("add", b[j++]);
  return parts;
}

/** True when the two texts differ at all. */
export const hasChanges = (original: string, edited: string) => original !== edited;
