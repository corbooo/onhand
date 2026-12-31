import { useRef, useState } from "react";
import { Pressable, Text, View, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";

import Dialog from "@/components/dialogs/Dialog";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

import type { InventoryFolder, InventoryItem } from "@/features/inventories/types";
import type { ListItem } from "@/features/lists/types";
import type { ResourceType } from "@/types/resources";

import { exportItems, type ExportFormat } from "./format";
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
      const text = exportItems(resourceType, items, folders, format);
      if (copy) {
        if (!(await Clipboard.setStringAsync(text))) throw new Error("Could not access the clipboard.");
        setCopied(true);
      } else {
        const filename =
          (name
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
            .trim()
            .slice(0, 80) || "OnHand") + (format === "csv" ? ".csv" : ".txt");
        await saveExportFile(filename, text, format === "csv" ? "text/csv" : "text/plain");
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
          accessibilityRole="radio"
          accessibilityState={{ checked: format === option }}
          onPress={() => {
            setFormat(option);
            setCopied(false);
          }}
          style={[sharedStyles.outlinedCard, format === option && { borderColor: colors.primary, backgroundColor: colors.listSurface }]}
        >
          <Text style={sharedStyles.itemTitle}>{option === "csv" ? "CSV spreadsheet" : "Plain text"}</Text>
          <Text style={sharedStyles.caption}>
            {option === "csv"
              ? "Includes quantities, notes and resource-specific item details."
              : "Simple readable list of item names, quantities and units."}
          </Text>
        </Pressable>
      ))}
      <View style={[sharedStyles.rowBetween, { marginTop: spacing.xs }]}>
        <Pressable disabled={disabled || pending} onPress={() => void perform(true)}>
          <Text style={sharedStyles.actionText}>Copy to clipboard</Text>
        </Pressable>
        {copied && <Text style={sharedStyles.caption}>Copied</Text>}
      </View>
    </Dialog>
  );
}
