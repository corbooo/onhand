import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { DialogFrame, DialogCancel } from "@/components/dialogs/Dialog";
import MessageDialog from "@/components/dialogs/MessageDialog";
import SelectionDialog from "@/components/dialogs/SelectionDialog";
import InventoryMatchDialog from "@/features/inventories/components/InventoryMatchDialog";

import { AddIcon, InventoryIcon, LinkIcon, ListIcon, UnlinkIcon } from "@/icons";

import type { ItemMatch } from "@/features/items/types";
import type { useResourceConnections } from "@/features/spaces/hooks/useResourceConnections";
import type { ResourceType } from "@/types/resources";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

type Props = {
  resourceId: string;
  resourceType: ResourceType;
  connections: ReturnType<typeof useResourceConnections>;
  disabled: boolean;
  busy: boolean;
  onMatch: (targetId: string, match: ItemMatch) => Promise<void>;
};

export default function ResourceConnectionDialogs({ resourceId, resourceType, connections, disabled, busy, onMatch }: Props) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { mode, target, label, linked, choices, loading, error, close, open, showManager, select, unlink } = connections;

  if (!mode) return null;

  if (mode === "manage") {
    const TargetIcon = resourceType === "inventory" ? ListIcon : InventoryIcon;

    const title = resourceType === "inventory" ? "Connected lists" : "Connected inventories";

    return (
      <DialogFrame visible title={title} busy={busy} onClose={close}>
        {linked.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <LinkIcon width={24} height={24} color={colors.secondary} />
            </View>

            <View style={sharedStyles.itemDetails}>
              <Text style={sharedStyles.itemTitle}>{resourceType === "list" ? "No inventories linked yet" : "No lists linked yet"}</Text>

              <Text style={styles.helperText}>
                {resourceType === "list" ? "Move checked items directly into your inventory." : "Add items that need restocking to a shopping list."}
              </Text>
            </View>
          </View>
        ) : (
          <ScrollView style={styles.connectionList} contentContainerStyle={styles.connectionContent} showsVerticalScrollIndicator={false}>
            {linked.map((item) => (
              <View key={item.id} style={styles.connection}>
                <View style={sharedStyles.rowSmall}>
                  <TargetIcon width={22} height={22} color={colors.secondary} />

                  <Text style={[sharedStyles.itemTitle, { flex: 1 }]} numberOfLines={2}>
                    {item.name}
                  </Text>
                </View>

                <View style={sharedStyles.separator} />

                <View style={sharedStyles.row}>
                  <Pressable style={[styles.action, disabled && sharedStyles.disabled]} disabled={disabled} onPress={() => open("match", item)}>
                    <LinkIcon width={18} height={18} color={colors.secondary} />
                    <Text style={sharedStyles.actionText}>Match items</Text>
                  </Pressable>

                  <Pressable style={[styles.action, disabled && sharedStyles.disabled]} disabled={disabled} onPress={() => open("unlink", item)}>
                    <UnlinkIcon width={18} height={18} color={colors.danger} />
                    <Text style={sharedStyles.dangerText}>Unlink</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        <Pressable style={[styles.linkButton, disabled && sharedStyles.disabled]} disabled={disabled} onPress={() => open("link")}>
          <AddIcon width={20} height={20} color={colors.onPrimary} />

          <Text style={sharedStyles.primaryButtonText}>
            Link {linked.length > 0 ? "another " : ""}
            {label.toLowerCase()}
          </Text>
        </Pressable>

        <View style={styles.footer}>
          <DialogCancel label="Done" busy={busy} onClose={close} />
        </View>
      </DialogFrame>
    );
  }

  if ((mode === "match" || mode === "auto-match") && target) {
    const inventoryId = resourceType === "inventory" ? resourceId : target.id;
    const listId = resourceType === "list" ? resourceId : target.id;

    return (
      <InventoryMatchDialog
        key={`${mode}:${inventoryId}:${listId}`}
        inventoryId={inventoryId}
        listId={listId}
        targetName={target.name}
        busy={disabled}
        automatic={mode === "auto-match"}
        onConfirm={(match) => onMatch(target.id, match)}
        onClose={showManager}
      />
    );
  }

  if (mode === "unlink" && target) {
    return (
      <MessageDialog
        visible
        title={`Unlink ${label}?`}
        message={`Remove the connection to "${target.name}"? Both resources and their items will be preserved.`}
        confirmLabel="Unlink"
        destructive
        busy={busy}
        disabled={disabled}
        error={error}
        onConfirm={unlink}
        onClose={showManager}
      />
    );
  }

  if (mode !== "link") return null;

  return (
    <SelectionDialog
      visible
      title={`Link ${label}`}
      options={choices.map((item) => ({ id: item.id, label: item.name }))}
      loading={loading}
      busy={busy}
      disabled={disabled}
      error={error}
      emptyMessage={`No unlinked ${label === "List" ? "lists" : "inventories"} in this Space`}
      onSelect={select}
      onClose={showManager}
    />
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    connectionList: { maxHeight: 290 },
    connectionContent: { gap: spacing.sm },
    connection: { ...sharedStyles.outline, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingTop: spacing.sm, gap: spacing.xs },
    action: { ...sharedStyles.row, flex: 1, minHeight: layout.touchTarget, justifyContent: "center", gap: spacing.xs },
    linkButton: { ...sharedStyles.button, ...sharedStyles.row, justifyContent: "center", backgroundColor: colors.secondary, gap: spacing.sm },
    emptyState: { ...sharedStyles.row, backgroundColor: colors.spaceSurface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
    emptyIcon: { ...sharedStyles.iconTarget, borderRadius: radius.sm, backgroundColor: colors.spaceBorder },
    helperText: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    footer: { alignItems: "flex-end" },
  }),
);
