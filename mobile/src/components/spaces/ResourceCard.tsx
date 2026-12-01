import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import EditIcon from "@/assets/icons/edit.svg";
import ForwardIcon from "@/assets/icons/forward.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import ListIcon from "@/assets/icons/list.svg";
import TrashIcon from "@/assets/icons/trash.svg";

import DropdownMenu from "@/components/ui/DropdownMenu";

import type { SpaceResource } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

type ResourceCardProps = {
  resource: SpaceResource;
  spaceName?: string;
  disabled?: boolean;
  onRename?: () => void;
  onDelete?: () => void;
};

export default function ResourceCard({
  resource,
  spaceName,
  disabled = false,
  onRename,
  onDelete,
}: ResourceCardProps) {
  const isList = resource.type === "list";
  const Icon = isList ? ListIcon : InventoryIcon;
  const color = isList ? colors.primary : colors.inventory;
  const backgroundColor = isList ? colors.listSurface : colors.inventorySurface;
  const hasActions = !!onRename && !!onDelete;

  return (
    <View style={[sharedStyles.card, styles.card]}>
      <Link
        href={
          isList
            ? { pathname: "/lists/[listId]", params: { listId: resource.id } }
            : { pathname: "/inventories/[inventoryId]", params: { inventoryId: resource.id } }
        }
        asChild
      >
        <Pressable style={styles.link}>
          <View style={[styles.icon, { backgroundColor }]}>
            <Icon width={24} height={24} color={color} />
          </View>

          <View style={sharedStyles.itemDetails}>
            <Text style={sharedStyles.itemTitle} numberOfLines={2}>
              {resource.name}
            </Text>

            <Text style={sharedStyles.caption} numberOfLines={1}>
              {isList ? "List" : "Inventory"}

              {spaceName && (
                <>
                  {" · "}
                  <Text style={{ color: colors.secondary }}>{spaceName}</Text>
                </>
              )}
            </Text>
          </View>

          {!hasActions && <ForwardIcon width={16} height={16} color={colors.muted} />}
        </Pressable>
      </Link>

      {onRename && onDelete && (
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...sharedStyles.row,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  link: {
    ...sharedStyles.row,
    flex: 1,
    gap: spacing.sm,
    minHeight: layout.touchTarget,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
});
