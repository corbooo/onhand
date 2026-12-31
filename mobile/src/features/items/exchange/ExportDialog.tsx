import { useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import Dialog from "@/components/dialogs/Dialog";
import type { InventoryFolder, InventoryItem } from "@/features/inventories/types";
import type { ListItem } from "@/features/lists/types";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/styles";
import type { ResourceType } from "@/types/resources";

import ExchangeChoices from "./ExchangeChoices";
import { saveExportFile, shareExportFile } from "./exportFile";
import ExportOptionsForm from "./ExportOptionsForm";
import { exportFileName } from "./fileFormat";
import { defaultTableExport, defaultTextExport, exportFileType, exportItems, type Delimiter, type ExportFormat } from "./format";

type FileChoice = Delimiter | "text";

const fileChoices: { value: FileChoice; label: string; description: string }[] = [
  { value: ",", label: "CSV", description: "Keep item details in columns for Excel, Sheets or OnHand." },
  { value: "\t", label: "TSV", description: "Tab-separated columns for pasting into a spreadsheet." },
  { value: "text", label: "Plain text · TXT", description: "A readable list of names, quantities and units." },
  { value: ";", label: "CSV (;)", description: "Use semicolons for spreadsheets that use a comma for decimals." },
  { value: "|", label: "Pipe · TXT", description: "Columns separated by a vertical bar (|)." },
];

type Props = {
  name: string;
  resourceType: ResourceType;
  items: (ListItem | InventoryItem)[];
  folders?: InventoryFolder[];
  disabled: boolean;
  onClose: () => void;
};

export default function ExportDialog({ name, resourceType, items, folders = [], disabled, onClose }: Props) {
  const { sharedStyles } = useTheme();
  const [format, setFormat] = useState<ExportFormat>("csv");
  const [customize, setCustomize] = useState(false);
  const [textOptions, setTextOptions] = useState(defaultTextExport);
  const [tableOptions, setTableOptions] = useState(() => defaultTableExport(resourceType));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const running = useRef(false);

  const choice = format === "text" ? "text" : tableOptions.delimiter;
  const options = { text: textOptions, table: tableOptions };
  const preview = exportItems(resourceType, items.slice(0, 3), folders, format, options);
  const { extension, mimeType } = exportFileType(format, tableOptions.delimiter);
  const filename = exportFileName(name, extension);
  const web = Platform.OS === "web";
  const canShare = !web || (typeof navigator !== "undefined" && !!navigator.canShare);

  function clearFeedback() {
    setFeedback(null);
    setError(null);
  }

  async function perform(action: "copy" | "save" | "share") {
    if (disabled || running.current) return;
    running.current = true;
    setPending(true);
    clearFeedback();
    try {
      const text = exportItems(resourceType, items, folders, format, options);
      if (action === "copy") {
        if (!(await Clipboard.setStringAsync(text))) throw new Error("Could not access the clipboard.");
        setFeedback("Copied to clipboard.");
      } else if (action === "share") {
        await shareExportFile(filename, text, mimeType);
      } else {
        setFeedback(await saveExportFile(filename, text, mimeType));
      }
    } catch (error) {
      setError(getErrorMessage(error, "Could not export the items."));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog
      visible
      title="Export items"
      form
      busy={pending}
      disabled={disabled}
      error={error}
      confirmLabel={web ? "Download" : "Save to folder"}
      onConfirm={() => void perform("save")}
      onClose={onClose}
    >
      <Text style={sharedStyles.subtitle}>
        {name} · {items.length} {items.length === 1 ? "item" : "items"}
      </Text>

      <ExchangeChoices<FileChoice>
        options={fileChoices.filter(({ value }) => value === choice || (value !== ";" && value !== "|"))}
        value={choice}
        disabled={pending}
        onChange={(value) => {
          setFormat(value === "text" ? "text" : "csv");
          if (value !== "text") setTableOptions({ ...tableOptions, delimiter: value });
          clearFeedback();
        }}
      />
      <Text style={sharedStyles.caption}>{fileChoices.find(({ value }) => value === choice)?.description}</Text>
      <View style={sharedStyles.rowBetween}>
        <Pressable disabled={pending} onPress={() => setCustomize(!customize)}>
          <Text style={sharedStyles.actionText}>{customize ? "Hide options" : "Customize format"}</Text>
        </Pressable>
        {customize && (
          <Pressable
            disabled={pending}
            onPress={() => {
              setTextOptions(defaultTextExport);
              setTableOptions(defaultTableExport(resourceType));
              clearFeedback();
            }}
          >
            <Text style={sharedStyles.actionText}>Reset</Text>
          </Pressable>
        )}
      </View>
      {customize && (
        <ExportOptionsForm
          resourceType={resourceType}
          format={format}
          textOptions={textOptions}
          tableOptions={tableOptions}
          disabled={pending}
          onChangeText={(value) => {
            setTextOptions(value);
            clearFeedback();
          }}
          onChangeTable={(value) => {
            setTableOptions(value);
            clearFeedback();
          }}
        />
      )}
      <View style={sharedStyles.outlinedCard}>
        <Text style={sharedStyles.caption}>Preview{items.length > 3 ? " (first 3 items)" : ""}</Text>
        <Text selectable style={sharedStyles.subtitle} numberOfLines={8}>
          {preview || "No items"}
        </Text>
      </View>
      <View style={sharedStyles.section}>
        <Text style={sharedStyles.itemTitle} selectable>
          {filename}
        </Text>
        <Text style={sharedStyles.caption}>
          {web ? "Your browser handles the download." : "Choose a folder on your device. You can also share the file with another app."}
        </Text>
        <View style={[sharedStyles.rowMedium, { flexWrap: "wrap" }]}>
          <Pressable disabled={disabled || pending} onPress={() => void perform("copy")}>
            <Text style={sharedStyles.actionText}>Copy text</Text>
          </Pressable>
          {canShare && (
            <Pressable disabled={disabled || pending} onPress={() => void perform("share")}>
              <Text style={sharedStyles.actionText}>Share file</Text>
            </Pressable>
          )}
        </View>
        {!!feedback && <Text style={sharedStyles.subtitle}>{feedback}</Text>}
      </View>
    </Dialog>
  );
}
