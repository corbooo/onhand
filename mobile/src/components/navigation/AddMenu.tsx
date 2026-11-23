import { Pressable, StyleSheet, Text, View } from "react-native";

import AddIcon from "@/assets/icons/add.svg";
import FolderIcon from "@/assets/icons/folder.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import LinkIcon from "@/assets/icons/link.svg";
import UnlinkIcon from "@/assets/icons/unlink.svg";
import ListIcon from "@/assets/icons/list.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";

import { colors } from "@/theme/colors";

type AddMenuProps = {
  options: string[];
  enabledOptions: string[];
  onSelect: (option: string) => void;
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

export default function AddMenu({ options, enabledOptions, onSelect }: AddMenuProps) {
  return (
    <View style={styles.panel}>
      {options.map((option) => {
        const enabled = enabledOptions.includes(option);
        const { Icon, color } = optionDetails[option] ?? { Icon: AddIcon, color: colors.muted };

        return (
          <Pressable
            key={option}
            style={[styles.option, !enabled && { opacity: 0.4 }]}
            disabled={!enabled}
            onPress={() => onSelect(option)}
          >
            <Icon width={26} height={26} color={color} />
            <Text style={styles.optionText}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: 280,
    padding: 8,
    gap: 8,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 56,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
});
