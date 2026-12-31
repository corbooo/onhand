import * as DocumentPicker from "expo-document-picker";
import { File as ExpoFile } from "expo-file-system";
import { Platform } from "react-native";

import { apiPostForm } from "@/lib/api";

export type ImportPhoto = DocumentPicker.DocumentPickerAsset;

export async function pickImportPhoto(): Promise<ImportPhoto | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ["image/jpeg", "image/png"], copyToCacheDirectory: true, base64: false });

  if (result.canceled) return null;

  return result.assets[0] ?? null;
}

export function releaseImportPhoto(photo: ImportPhoto) {
  if (Platform.OS === "web" && photo.uri.startsWith("blob:")) {
    URL.revokeObjectURL(photo.uri);
  }
}

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

export async function recognizeImportPhoto(photo: ImportPhoto): Promise<string> {
  const file = Platform.OS === "web" ? photo.file : new ExpoFile(photo.uri);

  if (!file) {
    throw new Error("Could not access the selected photo.");
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error("Could not access the selected photo.");
  }
  if (file.size === 0) {
    throw new Error("The selected photo is empty.");
  }

  const form = new FormData();
  form.append("photo", file);

  const result = await apiPostForm<{ text: string }>("/imports/photo", form, true);

  if (typeof result?.text !== "string" || !result.text.trim()) {
    throw new Error("No readable text was found.");
  }

  return result.text;
}
