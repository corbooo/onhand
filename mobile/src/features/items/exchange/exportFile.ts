import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export async function saveExportFile(name: string, text: string, mimeType: string) {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (error instanceof Error && /cancelled|canceled/i.test(error.message)) return null;
    throw new Error("Could not open the folder picker. Try Share file instead.");
  }

  try {
    // Android's document provider resolves duplicates. iOS requires a new name.
    let filename = name;
    if (Platform.OS === "ios") {
      const dot = name.lastIndexOf(".");
      let copy = 2;
      while (new File(folder, filename).exists) {
        filename = name.slice(0, dot) + " (" + copy++ + ")" + name.slice(dot);
      }
    }
    const file = folder.createFile(filename, mimeType);
    file.write(text);
    return "Saved to the selected folder.";
  } catch {
    throw new Error("Could not save the file. Choose a writable folder or try Share file.");
  }
}

export async function shareExportFile(name: string, text: string, mimeType: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is unavailable. Save the file or copy the text instead.");
  const folder = new Directory(Paths.cache, "export-" + Date.now());
  folder.create();
  const file = folder.createFile(name, mimeType);
  file.write(text);
  // The receiving app can still be reading the file after the sheet closes.
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: "Share " + name });
}
