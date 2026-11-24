import { Pressable, StyleSheet, Text, View } from "react-native";

import AddIcon from "@/assets/icons/add.svg";
import FolderIcon from "@/assets/icons/folder.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import LinkIcon from "@/assets/icons/link.svg";
import UnlinkIcon from "@/assets/icons/unlink.svg";
import ListIcon from "@/assets/icons/list.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";

import type { MenuAction } from "@/context/MenuContext";

import { colors } from "@/theme/colors";
import { fontSize, radius, spacing } from "@/theme/tokens";

type AddMenuProps = {
  actions: MenuAction[];
  onSelect: (action: MenuAction) => void;
};

const optionDetails: Record<string, { Icon: typeof AddIcon; color: string }> = {
  "Add Item": { Icon: AddIcon, color: colors.primary },
  "New List": { Icon: ListIcon, color: colors.primary },
  "New Inventory": { Icon: InventoryIcon, color: colors.inventory },
  "New Folder": { Icon: FolderIcon, color: colors.folder },
  "New Space": { Icon: SpacesIcon, color: colors.secondary },
  "Choose a Space": { Icon: SpacesIcon, color: colors.secondary },
  "Link List": { Icon: LinkIcon, color: colors.secondary },
  "Unlink List": { Icon: UnlinkIcon, color: colors.secondary },
};

export default function AddMenu({ actions, onSelect }: AddMenuProps) {
  return (
    <View style={styles.panel}>
      {actions.map((action) => {
        const { label, enabled = true } = action;
        const { Icon, color } = optionDetails[label] ?? { Icon: AddIcon, color: colors.muted };

        return (
          <Pressable
            key={label}
            style={[styles.option, !enabled && { opacity: 0.4 }]}
            disabled={!enabled}
            onPress={() => onSelect(action)}
          >
            <Icon width={26} height={26} color={color} />
            <Text style={styles.optionText}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: 280,
    padding: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionText: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: "600",
  },
});
