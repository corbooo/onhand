import { Platform } from "react-native";
import { File as ExpoFile } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { apiPostFile } from "@/lib/api";

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export type PhotoSource = "photo" | "camera";

async function pickPhoto(source: PhotoSource) {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
  if (source === "photo") return ImagePicker.launchImageLibraryAsync(options);

  if (Platform.OS !== "web") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error(
        permission.canAskAgain
          ? "Allow camera access to take a photo, or choose an existing photo."
          : "Enable camera access for this app in Settings, or choose an existing photo.",
      );
    }
  }
  return ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.back });
}

async function prepareNativePhoto(uri: string) {
  const context = ImageManipulator.manipulate(uri, { maxWidth: 3000, maxHeight: 3000 });
  try {
    const image = await context.renderAsync();
    try {
      const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
      return new ExpoFile(result.uri);
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

export async function importPhoto(source: PhotoSource) {
  const result = await pickPhoto(source);
  if (result.canceled) return null;
  const photo = result.assets[0];
  if (!photo) return null;

  let prepared: ExpoFile | undefined;
  try {
    let file: ExpoFile | Blob | undefined = photo.file;
    if (Platform.OS !== "web") {
      // Keep small PNGs lossless, including transparent text on screenshots.
      if (photo.mimeType === "image/png" && photo.width * photo.height <= 9000000 && (photo.fileSize ?? Infinity) <= MAX_PHOTO_BYTES) {
        file = new ExpoFile(photo.uri);
      } else {
        prepared = await prepareNativePhoto(photo.uri).catch(() => {
          throw new Error("Could not open this image. Try a JPEG, PNG or screenshot.");
        });
        file = prepared;
      }
    }
    if (!file) throw new Error("Could not access the selected photo.");
    if (!file.size) throw new Error("The selected photo is empty.");
    if (file.size > MAX_PHOTO_BYTES) throw new Error("Crop the photo or choose one no larger than 8 MiB.");

    const data = await apiPostFile<{ text: string }>("/imports/photo", file);
    if (typeof data?.text !== "string" || !data.text.trim()) throw new Error("No readable text was found.");
    // Tesseract can mistake the lowercase L in lb for an I or a vertical bar.
    const text = data.text.trim().replace(/(\d[ \t]*)[Ii|](bs?)\b/g, "$1l$2");
    return { name: photo.fileName || "List photo", text };
  } finally {
    if (Platform.OS === "web" && photo.uri.startsWith("blob:")) URL.revokeObjectURL(photo.uri);
    try {
      prepared?.delete();
    } catch {
      // Cache cleanup must not discard a successful scan.
    }
  }
}
