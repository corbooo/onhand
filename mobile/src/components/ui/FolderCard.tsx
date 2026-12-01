import { Pressable, StyleSheet, Text, View } from "react-native";

import EditIcon from "@/assets/icons/edit.svg";
import FolderIcon from "@/assets/icons/folder.svg";
import TrashIcon from "@/assets/icons/trash.svg";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, spacing } from "@/theme/tokens";

type FolderCardProps = {
  name: string;
  itemCount: number;
  disabled?: boolean;
  navigationDisabled?: boolean;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
};

export default function FolderCard({
  name,
  itemCount,
  disabled = false,
  navigationDisabled = disabled,
  onOpen,
  onRename,
  onDelete,
}: FolderCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [sharedStyles.card, styles.card, pressed && { opacity: 0.8 }]}
      onPress={onOpen}
      disabled={navigationDisabled}
      accessibilityRole="button"
    >
      <View style={sharedStyles.rowBetween}>
        <FolderIcon width={28} height={28} color={colors.folder} />

        <View style={sharedStyles.row}>
          <DropdownMenu
            disabled={disabled}
            actions={[
              {
                label: "Rename",
                icon: <EditIcon width={20} height={20} color={colors.muted} />,
                onPress: onRename,
              },
              {
                label: "Delete",
                icon: <TrashIcon width={20} height={20} color={colors.danger} />,
                onPress: onDelete,
                destructive: true,
              },
            ]}
          />

          <DragHandle />
        </View>
      </View>

      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>

      <Text style={[sharedStyles.caption, styles.caption]}>
        {itemCount} {itemCount === 1 ? "item" : "items"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.folderSurface,
    borderWidth: 1,
    borderColor: colors.folderBorder,
  },
  name: {
    ...sharedStyles.itemTitle,
    fontSize: fontSize.heading,
  },
  caption: {
    color: colors.folderMuted,
  },
});
