import { checkSource, MAX_SOURCE_BYTES } from "./model.ts";

export function exportFileName(resourceName: string, extension: string) {
  const cleaned = resourceName
    .replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, "_")
    .trim()
    .replace(/\.(csv|tsv|txt)$/i, "");
  const base =
    Array.from(cleaned)
      .slice(0, 60)
      .join("")
      .replace(/[. ]+$/, "") || "OnHand";
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base);
  return (reserved ? "_" : "") + base + extension;
}

export function validateImportFile(name: string, size: number) {
  if (/\.(xlsx?|xlsm|ods|numbers)$/i.test(name)) throw new Error("Export this spreadsheet as CSV or TSV first, then choose that file.");
  if (/\.(pdf|docx?|rtf|zip)$/i.test(name)) throw new Error("Choose a TXT, CSV or TSV file, or scan a screenshot with Choose photo.");
  if (size > MAX_SOURCE_BYTES) throw new Error("Choose a file no larger than 256 KiB.");
  if (size === 0) throw new Error("This file is empty. Choose another file.");
}

export function validateImportText(text: string) {
  if (text.includes("\u0000") || text.includes("\ufffd")) throw new Error("Save this file as UTF-8 text, CSV or TSV and try again.");
  checkSource(text);
  return text.replace(/^\uFEFF/, "");
}
