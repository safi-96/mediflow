/** Generates short, prefixed ids: newId("apt") -> "apt_3f9a1c2b". Works in browser and Node. */
export function newId(prefix: string): string {
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
  return `${prefix}_${uuid.replace(/-/g, "").slice(0, 8)}`;
}
