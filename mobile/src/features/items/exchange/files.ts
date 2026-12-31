import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { MAX_SOURCE_BYTES } from "./format";

export async function pickImportFile(): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["text/plain", "text/csv", "text/tab-separated-values", "application/csv", "application/vnd.ms-excel", "application/octet-stream"],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  if ((asset.size ?? file.size) > MAX_SOURCE_BYTES) throw new Error("Choose a file no larger than 256 KiB.");
  return { name: asset.name, text: await file.text() };
}

export async function saveExportFile(name: string, text: string, mimeType: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("File sharing is unavailable on this device. You can still copy the data.");
  const file = new File(Paths.cache, Date.now() + "-" + name);
  file.create({ overwrite: true });
  file.write(text);
  // Keep the shared file in the cache so the receiving app can finish reading it.
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: "Export OnHand items" });
}
