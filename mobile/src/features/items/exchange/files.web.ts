import * as DocumentPicker from "expo-document-picker";

import { MAX_SOURCE_BYTES } from "./format";

export async function pickImportFile(): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["text/plain", "text/csv", "text/tab-separated-values", ".csv", ".tsv", ".txt"],
    base64: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  try {
    if (!asset.file) throw new Error("Could not read the selected file.");
    if (asset.file.size > MAX_SOURCE_BYTES) throw new Error("Choose a file no larger than 256 KiB.");
    return { name: asset.name, text: await asset.file.text() };
  } finally {
    URL.revokeObjectURL(asset.uri);
  }
}

export async function saveExportFile(name: string, text: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
