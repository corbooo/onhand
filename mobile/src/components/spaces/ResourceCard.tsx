import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import InventoryIcon from "@/assets/icons/inventory.svg";
import ListIcon from "@/assets/icons/list.svg";

import DropdownMenu from "@/components/ui/DropdownMenu";

import type { SpaceResource } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ResourceCardProps = {
  resource: SpaceResource;
  disabled?: boolean;
  onRename: () => void;
  onDelete: () => void;
};

export default function ResourceCard({
  resource,
  disabled = false,
  onRename,
  onDelete,
}: ResourceCardProps) {
  const isList = resource.type === "list";
  const Icon = isList ? ListIcon : InventoryIcon;

  return (
    <View style={[sharedStyles.card, styles.card]}>
      <Link
        href={
          isList
            ? {
                pathname: "/lists/[listId]",
                params: { listId: resource.id },
              }
            : {
                pathname: "/inventories/[inventoryId]",
                params: { inventoryId: resource.id },
              }
        }
        asChild
      >
        <Pressable style={StyleSheet.flatten([sharedStyles.row, styles.link])}>
          <Icon width={28} height={28} color={isList ? colors.primary : colors.inventory} />

          <View style={sharedStyles.itemDetails}>
            <Text style={sharedStyles.itemTitle}>{resource.name}</Text>
          </View>
        </Pressable>
      </Link>

      <DropdownMenu
        disabled={disabled}
        actions={[
          { label: "Rename", onPress: onRename },
          { label: "Delete", onPress: onDelete, destructive: true },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  link: {
    flex: 1,
    gap: spacing.md,
  },
});
