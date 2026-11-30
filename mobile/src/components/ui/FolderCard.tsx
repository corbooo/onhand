import { Pressable, StyleSheet, Text, View } from "react-native";

import FolderIcon from "@/assets/icons/folder.svg";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type FolderCardProps = {
  name: string;
  itemCount: number;
  disabled?: boolean;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
};

export default function FolderCard({
  name,
  itemCount,
  disabled = false,
  onOpen,
  onRename,
  onDelete,
}: FolderCardProps) {
  return (
    <Pressable
      style={[sharedStyles.card, styles.card]}
      onPress={onOpen}
      disabled={disabled}
    >
      <View style={sharedStyles.rowBetween}>
        <FolderIcon width={28} height={28} color={colors.folder} />

        <DropdownMenu
          disabled={disabled}
          actions={[
            { label: "Rename", onPress: onRename },
            { label: "Delete", onPress: onDelete, destructive: true },
          ]}
        />
      </View>

      <View style={sharedStyles.rowBetween}>
        <View style={sharedStyles.itemDetails}>
          <Text style={sharedStyles.itemTitle} numberOfLines={1}>
            {name}
          </Text>

          <Text style={sharedStyles.caption}>
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </Text>
        </View>

        <DragHandle />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.sm,
    gap: spacing.xs,
  },
});