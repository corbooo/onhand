import { useRef, useState } from "react";
import { Pressable, Text, View, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";

import Dialog from "@/components/dialogs/Dialog";

import { getErrorMessage } from "@/lib/errors";

import type { InventoryFolder, InventoryItem } from "@/features/inventories/types";
import type { ListItem } from "@/features/lists/types";
import type { ResourceType } from "@/types/resources";

import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

import { defaultTableExport, defaultTextExport, exportFileType, exportItems, type ExportFormat } from "./format";
import ExportOptionsForm from "./ExportOptionsForm";
import { saveExportFile } from "./files";

type Props = {
  name: string;
  resourceType: ResourceType;
  items: (ListItem | InventoryItem)[];
  folders?: InventoryFolder[];
  disabled: boolean;
  onClose: () => void;
};

export default function ExportDialog({ name, resourceType, items, folders = [], disabled, onClose }: Props) {
  const { colors, sharedStyles } = useTheme();
  const [format, setFormat] = useState<ExportFormat>("csv");
  const [customize, setCustomize] = useState(false);
  const [textOptions, setTextOptions] = useState(defaultTextExport);
  const [tableOptions, setTableOptions] = useState(() => defaultTableExport(resourceType));
  const options = { text: textOptions, table: tableOptions };
  const preview = exportItems(resourceType, items.slice(0, 3), folders, format, options);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const running = useRef(false);

  async function perform(copy: boolean) {
    if (disabled || running.current) return;
    running.current = true;
    setPending(true);
    setError(null);
    setCopied(false);
    try {
      const text = exportItems(resourceType, items, folders, format, options);
      if (copy) {
        if (!(await Clipboard.setStringAsync(text))) throw new Error("Could not access the clipboard.");
        setCopied(true);
      } else {
        const { extension, mimeType } = exportFileType(format, tableOptions.delimiter);
        const filename =
          (name
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
            .trim()
            .slice(0, 80) || "OnHand") + extension;
        await saveExportFile(filename, text, mimeType);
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
      confirmLabel={Platform.OS === "web" ? "Download" : "Share file"}
      onConfirm={() => void perform(false)}
      onClose={onClose}
    >
      <Text style={sharedStyles.subtitle}>
        {name} · {items.length} {items.length === 1 ? "item" : "items"}
      </Text>

      {(["csv", "text"] as const).map((option) => (
        <Pressable
          key={option}
          disabled={pending}
          onPress={() => {
            setFormat(option);
            setCopied(false);
          }}
          style={[sharedStyles.outlinedCard, format === option && { borderColor: colors.primary, backgroundColor: colors.listSurface }]}
        >
          <Text style={sharedStyles.itemTitle}>{option === "csv" ? "Spreadsheet / separated fields" : "Plain text"}</Text>
          <Text style={sharedStyles.caption}>
            {option === "csv"
              ? "Choose columns and separators for spreadsheets or other apps."
              : "Simple readable list of item names, quantities and units."}
          </Text>
        </Pressable>
      ))}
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
              setCopied(false);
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
            setCopied(false);
          }}
          onChangeTable={(value) => {
            setTableOptions(value);
            setCopied(false);
          }}
        />
      )}
      <View style={sharedStyles.outlinedCard}>
        <Text style={sharedStyles.caption}>Preview{items.length > 3 ? " (first 3 items)" : ""}</Text>
        <Text selectable style={sharedStyles.subtitle} numberOfLines={8}>
          {preview || "No items"}
        </Text>
      </View>
      <View style={[sharedStyles.rowBetween, { marginTop: spacing.xs }]}>
        <Pressable disabled={disabled || pending} onPress={() => void perform(true)}>
          <Text style={sharedStyles.actionText}>Copy to clipboard</Text>
        </Pressable>
        {copied && <Text style={sharedStyles.caption}>Copied</Text>}
      </View>
    </Dialog>
  );
}
