import { describe, expect, it } from "vitest";
import { validateFileBasics, modelSupportsAttachment, MAX_FILE_BYTES, MAX_ATTACHMENTS, FileValidationError } from "../files";

function makeFile(name: string, type: string, sizeBytes: number): File {
  const buffer = new Uint8Array(sizeBytes);
  return new File([buffer], name, { type });
}

describe("validateFileBasics", () => {
  it("accepts a small image under the size limit", () => {
    const file = makeFile("photo.png", "image/png", 1024);
    expect(() => validateFileBasics(file, 0)).not.toThrow();
  });

  it("rejects a file larger than 10 MB", () => {
    const file = makeFile("huge.png", "image/png", MAX_FILE_BYTES + 1);
    expect(() => validateFileBasics(file, 0)).toThrow(FileValidationError);
  });

  it("rejects an unsupported file type", () => {
    const file = makeFile("archive.zip", "application/zip", 1024);
    expect(() => validateFileBasics(file, 0)).toThrow(FileValidationError);
  });

  it("rejects adding a 6th attachment", () => {
    const file = makeFile("photo.png", "image/png", 1024);
    expect(() => validateFileBasics(file, MAX_ATTACHMENTS)).toThrow(FileValidationError);
  });

  it("accepts a .md file by extension even if the browser reports an empty mime type", () => {
    const file = makeFile("notes.md", "", 1024);
    expect(() => validateFileBasics(file, 0)).not.toThrow();
  });

  it("accepts a PDF file", () => {
    const file = makeFile("doc.pdf", "application/pdf", 1024);
    expect(() => validateFileBasics(file, 0)).not.toThrow();
  });
});

describe("modelSupportsAttachment", () => {
  it("requires the image modality for image attachments", () => {
    expect(modelSupportsAttachment(["text", "image"], "image")).toBe(true);
    expect(modelSupportsAttachment(["text"], "image")).toBe(false);
  });

  it("requires the file modality for pdf attachments", () => {
    expect(modelSupportsAttachment(["text", "file"], "pdf")).toBe(true);
    expect(modelSupportsAttachment(["text"], "pdf")).toBe(false);
  });

  it("always allows plain text attachments regardless of modalities", () => {
    expect(modelSupportsAttachment([], "text")).toBe(true);
  });
});
