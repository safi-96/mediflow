// Builds the downloadable SYNTHETIC sample documents in public/samples/ from
// src/lib/documents/sampleText.json (the same text the app uses for the mock AI).
// Run with: node scripts/generate-samples.mjs   (no dependencies)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const samples = JSON.parse(readFileSync(join(root, "src/lib/documents/sampleText.json"), "utf8"));
const outDir = join(root, "public/samples");
mkdirSync(outDir, { recursive: true });

const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

/** Minimal single-font PDF (Courier, monospaced so the lab table lines up). */
function buildPdf(title, lines) {
  const LINES_PER_PAGE = 52;
  const pages = [];
  for (let i = 0; i < lines.length; i += LINES_PER_PAGE)
    pages.push(lines.slice(i, i + LINES_PER_PAGE));
  const objs = []; // 1-based object bodies
  const add = (body) => objs.push(body) && objs.length;
  const catalog = add("");
  const pagesObj = add("");
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");
  const pageIds = pages.map((pageLines) => {
    const text = [
      "BT /F1 10 Tf 13 TL 50 790 Td",
      ...pageLines.map((l, i) => `${i === 0 ? "" : "T* "}(${esc(l)}) Tj`),
      "ET",
    ].join("\n");
    const content = add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    return add(
      `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R >>`,
    );
  });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] =
    `<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  const info = add(`<< /Title (${esc(title)}) /Producer (MediFlow synthetic sample generator) >>`);

  let out = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

for (const s of samples) {
  const file = join(outDir, s.fileName);
  if (s.format === "pdf") writeFileSync(file, buildPdf(s.title, s.lines));
  else writeFileSync(file, `${s.lines.join("\n")}\n`, "utf8");
  console.log("wrote", s.fileName);
}
