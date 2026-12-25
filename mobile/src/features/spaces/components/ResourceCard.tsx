import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import { InventoryIcon, ListIcon, PinIcon } from "@/icons";

import DropdownMenu from "@/components/ui/DropdownMenu";
import { deleteAction, editAction, pinAction } from "@/components/ui/menuActions";

import { usePinnedResources } from "@/context/PinnedResourcesContext";
import type { SpaceResource } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

type ResourceCardProps = { resource: SpaceResource; spaceName?: string; disabled?: boolean; onRename?: () => void; onDelete?: () => void };

export default function ResourceCard({ resource, spaceName, disabled = false, onRename, onDelete }: ResourceCardProps) {
  const pins = usePinnedResources();
  const pinned = pins.isPinned(resource);
  const isList = resource.type === "list";
  const Icon = isList ? ListIcon : InventoryIcon;
  const color = isList ? colors.primary : colors.inventory;
  const backgroundColor = isList ? colors.listSurface : colors.inventorySurface;
  const actions = [
    pinAction(() => void pins.togglePin(resource), pinned, pins.busy),
    ...(onRename ? [{ ...editAction(onRename, "Rename"), disabled }] : []),
    ...(onDelete ? [{ ...deleteAction(onDelete), disabled }] : []),
  ];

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
        </Pressable>
      </Link>

      {pinned && <PinIcon width={16} height={16} color={colors.secondary} />}
      <DropdownMenu actions={actions} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...sharedStyles.row, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs },
  link: { ...sharedStyles.row, flex: 1, gap: spacing.sm, minHeight: layout.touchTarget },
  icon: { ...sharedStyles.center, width: 40, height: 40, borderRadius: radius.sm },
});
