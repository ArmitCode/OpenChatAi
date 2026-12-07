import type { Attachment } from "./types";

export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ATTACHMENTS = 5;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const TEXT_TYPES = new Set(["text/plain", "text/markdown", "text/csv", "application/json"]);
const TEXT_EXTENSIONS = new Set(["md", "txt", "csv", "json"]);
const PDF_TYPE = "application/pdf";

export class FileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileValidationError";
  }
}

function extensionOf(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx === -1 ? "" : fileName.slice(idx + 1).toLowerCase();
}

function classifyFile(file: File): Attachment["kind"] {
  if (IMAGE_TYPES.has(file.type)) return "image";
  if (file.type === PDF_TYPE) return "pdf";
  if (TEXT_TYPES.has(file.type) || TEXT_EXTENSIONS.has(extensionOf(file.name))) return "text";
  throw new FileValidationError(
    `نوع فایل «${file.name}» پشتیبانی نمی‌شود. فقط تصویر، PDF و فایل متنی مجاز است.`
  );
}

export function validateFileBasics(file: File, currentCount: number): void {
  if (currentCount >= MAX_ATTACHMENTS) {
    throw new FileValidationError(`حداکثر ${MAX_ATTACHMENTS} پیوست در هر پیام مجاز است.`);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new FileValidationError(`فایل «${file.name}» بیش از ۱۰ مگابایت است.`);
  }
  classifyFile(file);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new FileValidationError(`خواندن فایل «${file.name}» ناموفق بود.`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new FileValidationError(`خواندن فایل «${file.name}» ناموفق بود.`));
    reader.readAsText(file);
  });
}

export async function fileToAttachment(file: File): Promise<Attachment> {
  const kind = classifyFile(file);
  const base: Attachment = {
    name: file.name,
    mime: file.type || "application/octet-stream",
    sizeBytes: file.size,
    kind,
  };

  if (kind === "text") {
    const textContent = await readAsText(file);
    return { ...base, textContent };
  }

  // Images and PDFs both travel to OpenRouter as base64 data URLs.
  const dataUrl = await readAsDataUrl(file);
  return { ...base, dataUrl };
}

/** Which attachment kinds a model can accept, derived from its input modalities. */
export function modelSupportsAttachment(
  modelModalities: string[],
  kind: Attachment["kind"]
): boolean {
  if (kind === "image") return modelModalities.includes("image");
  if (kind === "pdf") return modelModalities.includes("file");
  return true; // plain text is always folded into the message text, never rejected
}
