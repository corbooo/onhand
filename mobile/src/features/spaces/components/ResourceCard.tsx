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

type ResourceCardProps = {
  resource: SpaceResource;
  spaceName?: string;
  disabled?: boolean;
  compact?: boolean;
  onRename?: () => void;
  onDelete?: () => void;
};

export default function ResourceCard({ resource, spaceName, disabled = false, compact = false, onRename, onDelete }: ResourceCardProps) {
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
    <View
      style={[
        sharedStyles.outlinedCard,
        styles.card,
        compact && styles.compactCard,
        compact && { backgroundColor, borderColor: isList ? colors.listBorder : colors.inventoryBorder },
      ]}
    >
      <Link
        href={
          isList
            ? { pathname: "/lists/[listId]", params: { listId: resource.id } }
            : { pathname: "/inventories/[inventoryId]", params: { inventoryId: resource.id } }
        }
        asChild
      >
        <Pressable style={StyleSheet.flatten([styles.link, compact && styles.compactLink])}>
          {compact ? (
            <View style={styles.compactIcons}>
              <Icon width={22} height={22} color={color} />

              {pinned && <PinIcon width={16} height={16} color={colors.secondary} />}
            </View>
          ) : (
            <View style={[styles.icon, { backgroundColor }]}>
              <Icon width={24} height={24} color={color} />
            </View>
          )}

          <View style={compact ? styles.compactDetails : sharedStyles.itemDetails}>
            <Text style={sharedStyles.itemTitle} numberOfLines={2}>
              {resource.name}
            </Text>

            {spaceName && <Text style={[sharedStyles.caption, { color: colors.secondary }]}>{spaceName}</Text>}
          </View>
        </Pressable>
      </Link>

      {!compact && pinned && <PinIcon width={16} height={16} color={colors.secondary} />}

      <View style={compact && styles.compactMenu}>
        <DropdownMenu actions={actions} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...sharedStyles.row, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs },
  link: { ...sharedStyles.row, flex: 1, gap: spacing.sm, minHeight: layout.touchTarget },
  icon: { ...sharedStyles.center, width: 40, height: 40, borderRadius: radius.sm },
  compactCard: { flexDirection: "column", alignItems: "stretch", paddingHorizontal: 0, paddingVertical: 0, gap: 0 },
  compactLink: { flex: 0, flexDirection: "column", alignItems: "stretch", paddingHorizontal: spacing.md, paddingBottom: spacing.sm, gap: 0 },
  compactIcons: { ...sharedStyles.row, minHeight: layout.touchTarget, gap: spacing.sm, paddingRight: layout.touchTarget },
  compactDetails: { minWidth: 0, gap: spacing.xs },
  compactMenu: { position: "absolute", top: 0, right: 0 },
});
