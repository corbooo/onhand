import { Pressable, StyleSheet, Text, View } from "react-native";

import FolderIcon from "@/assets/icons/folder.svg";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";
import { deleteAction, editAction } from "@/components/ui/menuActions";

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
      style={({ pressed }) => [sharedStyles.outlinedCard, styles.card, pressed && { opacity: 0.8 }]}
      onPress={onOpen}
      disabled={navigationDisabled}
      accessibilityRole="button"
    >
      <View style={sharedStyles.rowBetween}>
        <FolderIcon width={28} height={28} color={colors.folder} />

        <View style={sharedStyles.row}>
          <DropdownMenu disabled={disabled} actions={[editAction(onRename, "Rename"), deleteAction(onDelete)]} />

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
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.folderSurface,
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
