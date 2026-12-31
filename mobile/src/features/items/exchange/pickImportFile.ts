import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";

import { validateImportFile, validateImportText } from "./fileFormat";

const textTypes = ["text/plain", "text/csv", "text/tab-separated-values", "application/csv", "application/vnd.ms-excel"];

export async function pickImportFile() {
  const web = Platform.OS === "web";
  const result = await DocumentPicker.getDocumentAsync({
    type: web ? [...textTypes, ".csv", ".tsv", ".txt"] : [...textTypes, "application/octet-stream"],
    base64: false,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  try {
    const file = web ? asset.file : new File(asset.uri);
    if (!file) throw new Error("Could not open this file. Choose a different file.");
    validateImportFile(asset.name, asset.size ?? file.size);
    return { name: asset.name, text: validateImportText(await file.text()) };
  } finally {
    if (web && asset.uri.startsWith("blob:")) URL.revokeObjectURL(asset.uri);
  }
}
