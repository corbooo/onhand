import * as DocumentPicker from "expo-document-picker";
import { File as ExpoFile } from "expo-file-system";
import { Platform } from "react-native";

import { apiPostBytes } from "@/lib/api";

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

export async function importPhoto() {
  const result = await DocumentPicker.getDocumentAsync({ type: ["image/jpeg", "image/png"], copyToCacheDirectory: true, base64: false });
  if (result.canceled) return null;

  const photo = result.assets[0];
  if (!photo) return null;

  try {
    const file = Platform.OS === "web" ? photo.file : new ExpoFile(photo.uri);
    if (!file) throw new Error("Could not access the selected photo.");
    if (file.size === 0) throw new Error("The selected photo is empty.");
    if (file.size > MAX_PHOTO_BYTES) throw new Error("Choose a photo no larger than 8 MiB.");

    const bytes = await file.arrayBuffer().catch(() => {
      throw new Error("Could not read this photo. Try saving it to your device first.");
    });
    const data = await apiPostBytes<{ text: string }>("/imports/photo", bytes);
    if (typeof data?.text !== "string" || !data.text.trim()) throw new Error("No readable text was found.");
    // Tesseract can mistake the lowercase L in lb for an uppercase I.
    const text = data.text.trim().replace(/(\d[ \t]*)I(bs?)\b/g, "$1l$2");
    return { name: photo.name, text };
  } finally {
    if (Platform.OS === "web" && photo.uri.startsWith("blob:")) URL.revokeObjectURL(photo.uri);
  }
}
