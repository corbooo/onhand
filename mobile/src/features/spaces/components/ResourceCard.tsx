import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import DragHandle from "@/components/ui/DragHandle";
import { deleteAction, editAction } from "@/components/ui/menuActions";
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import type { SpaceResource } from "@/features/spaces/api";
import { InventoryIcon, ListIcon, PinIcon } from "@/icons";
import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

import { useResourceAccent } from "../hooks/useResourceAccent";
import ResourceMenu from "./ResourceMenu";

type ResourceCardProps = {
  resource: SpaceResource;
  spaceName?: string;
  disabled?: boolean;
  compact?: boolean;
  reorderable?: boolean;
  showIcon?: boolean;
  onRename?: () => void;
  onDelete?: () => void;
};

export default function ResourceCard({
  resource,
  spaceName,
  disabled = false,
  compact = false,
  reorderable = false,
  showIcon = true,
  onRename,
  onDelete,
}: ResourceCardProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const pins = usePinnedResources();
  const pinned = pins.isPinned(resource);
  const isList = resource.type === "list";
  const Icon = isList ? ListIcon : InventoryIcon;
  const { color, backgroundColor, borderColor } = useResourceAccent(resource.type, resource.id);
  const actions = [
    ...(onRename ? [{ ...editAction(onRename, "Rename"), disabled }] : []),
    ...(onDelete ? [{ ...deleteAction(onDelete), disabled }] : []),
  ];

  return (
    <View
      style={[
        sharedStyles.outlinedCard,
        styles.card,
        { backgroundColor, borderColor, paddingLeft: showIcon ? spacing.sm : compact ? spacing.sm + spacing.xs : spacing.md },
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
        <Pressable style={StyleSheet.flatten([styles.link, compact && styles.compact])}>
          {showIcon && <Icon width={compact ? 26 : 30} height={compact ? 26 : 30} color={color} />}

          <View style={sharedStyles.itemDetails}>
            <Text style={[styles.name, compact && styles.compactName]} numberOfLines={compact ? 3 : 2}>
              {resource.name}
            </Text>

            {spaceName && <Text style={[sharedStyles.caption, { color: colors.secondary }]}>{spaceName}</Text>}
          </View>
          {pinned && <PinIcon width={compact ? 15 : 18} height={compact ? 15 : 18} color={colors.secondary} />}
        </Pressable>
      </Link>

      <View style={sharedStyles.row}>
        <ResourceMenu compact={compact} resource={resource} actions={actions} />

        {reorderable && <DragHandle targetStyle={[styles.dragTarget, compact && styles.compactDragTarget]} />}
      </View>
    </View>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({
    card: { ...sharedStyles.row, padding: 0 },
    link: { ...sharedStyles.row, flex: 1, minWidth: 0, gap: spacing.sm, minHeight: 60, paddingVertical: spacing.sm },
    compact: { gap: spacing.xs, minHeight: 64 },
    compactName: { fontSize: 17 },
    name: { ...sharedStyles.itemTitle, fontSize: 18 },
    dragTarget: { alignItems: "center", paddingRight: 0 },
    compactDragTarget: { width: 36, height: 40 },
  }),
);
