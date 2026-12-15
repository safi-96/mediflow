import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_BYTES,
  type DocumentStatus,
  type DocumentType,
} from "@/types";

export const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  lab_report: "Lab report",
  referral_letter: "Referral letter",
  prescription: "Prescription",
  insurance_card: "Insurance card",
  other: "Other",
};

export const DOC_STATUS_LABELS: Record<DocumentStatus, string> = {
  uploaded: "Uploaded",
  processing: "Processing",
  processed: "Processed",
  failed: "Failed",
};

export const ACCEPT_ATTR =
  ".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain";
export const ACCEPT_HINT = "PDF, PNG, JPG or TXT, up to 10 MB";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const EXT_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  txt: "text/plain",
};

/** Browsers sometimes leave `file.type` empty (e.g. drag from some apps), so fall back to the extension. */
export function mimeOf(file: Pick<File, "name" | "type">): string {
  if (file.type) return file.type === "image/jpg" ? "image/jpeg" : file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext] ?? "";
}

/** A friendly reason the file can't be uploaded, or null when it is fine. */
export function fileProblem(file: Pick<File, "name" | "type" | "size">): string | null {
  if (!(ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeOf(file)))
    return "Only PDF, PNG, JPG and TXT files are supported";
  if (file.size === 0) return "This file is empty";
  if (file.size > MAX_DOCUMENT_BYTES)
    return `This file is ${formatBytes(file.size)}. The limit is 10 MB`;
  return null;
}

/** Pick a sensible default document type from the file name so most uploads need no extra click. */
export function guessDocumentType(fileName: string): DocumentType {
  const n = fileName.toLowerCase();
  if (/(lab|result|panel|blood|test)/.test(n)) return "lab_report";
  if (/(referral|refer)/.test(n)) return "referral_letter";
  if (/(rx|prescri|medication|meds)/.test(n)) return "prescription";
  if (/(insurance|card|policy|member)/.test(n)) return "insurance_card";
  return "other";
}

export type FileKind = "pdf" | "image" | "text" | "other";
export function fileKind(mimeType: string): FileKind {
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "text/plain") return "text";
  return "other";
}

/** Reads a file into a data URL, reporting 0..1 progress as it goes. */
export function readAsDataUrl(
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    reader.onerror = () => reject(new Error("We couldn't read that file. Please try another one."));
    reader.onload = () => {
      onProgress?.(1);
      resolve(String(reader.result));
    };
    reader.readAsDataURL(file);
  });
}

/** Plain text of a TXT file, capped so the demo db stays small. The mock AI reads this later. */
export async function readTextContent(file: File, max = 100_000): Promise<string | undefined> {
  if (mimeOf(file) !== "text/plain") return undefined;
  return (await file.text()).slice(0, max);
}

/** data: URL -> Blob (iframes and downloads work better with blob: URLs than very long data: URLs). */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body = ""] = dataUrl.split(",");
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? "application/octet-stream";
  const bytes = head.includes(";base64") ? atob(body) : decodeURIComponent(body);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export function saveDataUrl(fileName: string, dataUrl: string) {
  const url = URL.createObjectURL(dataUrlToBlob(dataUrl));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
