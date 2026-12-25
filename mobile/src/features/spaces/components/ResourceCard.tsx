import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import { ForwardIcon, InventoryIcon, ListIcon } from "@/icons";

import DropdownMenu from "@/components/ui/DropdownMenu";
import { deleteAction, editAction } from "@/components/ui/menuActions";

import type { SpaceResource } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

type ResourceCardProps = {
  resource: SpaceResource;
  spaceName?: string;
  disabled?: boolean;
  pinned?: boolean;
  onTogglePin: () => void;
  onRename?: () => void;
  onDelete?: () => void;
};

export default function ResourceCard({ resource, spaceName, disabled = false, pinned = false, onTogglePin, onRename, onDelete }: ResourceCardProps) {
  const isList = resource.type === "list";
  const Icon = isList ? ListIcon : InventoryIcon;
  const color = isList ? colors.primary : colors.inventory;
  const backgroundColor = isList ? colors.listSurface : colors.inventorySurface;
  const actions = [
    ...(onTogglePin ? [{ label: pinned ? "Unpin" : "Pin", onPress: onTogglePin }] : []),
    ...(onRename ? [editAction(onRename, "Rename")] : []),
    ...(onDelete ? [deleteAction(onDelete)] : []),
  ];

  const hasActions = actions.length > 0;

  return (
    <View style={[sharedStyles.outlinedCard, styles.card]}>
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

            {spaceName && <Text style={[sharedStyles.caption, { color: colors.secondary }]}>{spaceName}</Text>}
          </View>

          {!hasActions && <ForwardIcon width={16} height={16} color={colors.muted} />}
        </Pressable>
      </Link>

      {hasActions && <DropdownMenu disabled={disabled} actions={actions} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...sharedStyles.row, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs },
  link: { ...sharedStyles.row, flex: 1, gap: spacing.sm, minHeight: layout.touchTarget },
  icon: { ...sharedStyles.center, width: 40, height: 40, borderRadius: radius.sm },
});
