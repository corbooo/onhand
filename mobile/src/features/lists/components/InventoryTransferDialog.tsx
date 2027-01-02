import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import Dialog from "@/components/dialogs/Dialog";
import { formatQuantity } from "@/features/items/utils";
import type { useListTransfer } from "@/features/lists/hooks/useListTransfer";
import { useTheme } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";
import type { ResourceSummary } from "@/types/resources";

type InventoryTransferDialogProps = { transfer: ReturnType<typeof useListTransfer>; inventories: ResourceSummary[]; disabled: boolean };

export default function InventoryTransferDialog({ transfer, inventories, disabled }: InventoryTransferDialogProps) {
  const { colors, sharedStyles } = useTheme();

  const [destinationId, setDestinationId] = useState<string | null>(null);

  const { items, selectedIds, pending, error, toggleItem, toggleAll, confirm, close } = transfer;

  if (!items) return null;

  const inventoryId = inventories.length === 1 ? inventories[0].id : inventories.find((inventory) => inventory.id === destinationId)?.id;

  const selectedCount = selectedIds.length;
  const allSelected = selectedCount === items.length;
  const blocked = disabled || pending;
  const singleItem = items.length === 1 ? items[0] : null;

  const plan = transfer.plan;

  if (plan) {
    const destination = inventories.find((inventory) => inventory.id === plan.inventoryId);

    return (
      <Dialog
        visible
        form
        title="Match existing items?"
        busy={pending}
        disabled={disabled || !destination}
        error={error}
        confirmLabel="Match & add"
        onConfirm={() => void confirm(plan.inventoryId)}
        onClose={transfer.backToSelection}
      >
        <Text style={sharedStyles.subtitle}>These items may already exist in {destination?.name ?? "your inventory"}.</Text>

        <View style={sharedStyles.outlinedCard}>
          {plan.matches.map((match) => (
            <View key={match.list_item_id} style={{ paddingVertical: spacing.sm }}>
              <Text style={sharedStyles.itemTitle}>{match.list_name}</Text>

              {match.list_name !== match.inventory_name && <Text style={sharedStyles.caption}>Match with {match.inventory_name}</Text>}
            </View>
          ))}
        </View>

        <Text style={sharedStyles.caption}>
          Matching connects these items to their existing inventory entries instead of creating duplicates. All {selectedCount} selected items will be
          transferred.
        </Text>
      </Dialog>
    );
  }

  return (
    <Dialog
      visible
      title="Add to inventory"
      form
      busy={pending}
      disabled={disabled}
      error={error}
      confirmLabel={singleItem ? "Move" : `Move ${selectedCount} ${selectedCount === 1 ? "item" : "items"}`}
      confirmDisabled={!inventoryId || selectedCount === 0}
      onConfirm={() => {
        if (inventoryId) void confirm(inventoryId);
      }}
      onClose={close}
    >
      {singleItem && (
        <View>
          <Text style={sharedStyles.itemTitle}>{singleItem.name}</Text>

          {!!formatQuantity(singleItem.quantity, singleItem.unit) && (
            <Text style={sharedStyles.caption}>{formatQuantity(singleItem.quantity, singleItem.unit)}</Text>
          )}
        </View>
      )}

      {inventories.length === 1 ? (
        <View style={sharedStyles.rowSmall}>
          <Text style={{ color: colors.inventory }}>→</Text>

          <Text style={[sharedStyles.itemTitle, { color: colors.inventory, flex: 1 }]}>{inventories[0].name}</Text>
        </View>
      ) : (
        <View style={sharedStyles.section}>
          <Text style={sharedStyles.subtitle}>Choose an inventory</Text>

          {inventories.map((inventory) => {
            const selected = inventory.id === inventoryId;

            return (
              <Pressable
                key={inventory.id}
                disabled={blocked}
                onPress={() => setDestinationId(inventory.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[
                  sharedStyles.outlinedCard,
                  sharedStyles.rowBetween,
                  selected && { borderColor: colors.inventory, backgroundColor: colors.inventorySurface },
                ]}
              >
                <Text style={[sharedStyles.itemTitle, { flex: 1 }]}>{inventory.name}</Text>

                {selected && <Text style={{ color: colors.inventory }}>✓</Text>}
              </Pressable>
            );
          })}

          {inventories.length === 0 && <Text style={sharedStyles.caption}>No linked inventories are available.</Text>}
        </View>
      )}

      {!singleItem && (
        <>
          <View style={sharedStyles.rowBetween}>
            <Text style={sharedStyles.subtitle}>
              {selectedCount} of {items.length} selected
            </Text>

            <Pressable onPress={toggleAll} disabled={blocked} accessibilityRole="button" hitSlop={8}>
              <Text style={sharedStyles.actionText}>{allSelected ? "Deselect all" : "Select all"}</Text>
            </Pressable>
          </View>

          <View style={{ gap: spacing.xs }}>
            {items.map((item) => {
              const selected = selectedIds.includes(item.id);
              const quantity = formatQuantity(item.quantity, item.unit);

              return (
                <Pressable
                  key={item.id}
                  disabled={blocked}
                  onPress={() => toggleItem(item.id)}
                  style={[sharedStyles.rowMedium, { minHeight: 48, paddingVertical: spacing.sm }]}
                >
                  <View
                    style={[
                      sharedStyles.center,
                      {
                        width: 24,
                        height: 24,
                        borderRadius: radius.sm,
                        borderWidth: 2,
                        borderColor: selected ? colors.inventory : colors.muted,
                        backgroundColor: selected ? colors.inventory : "transparent",
                      },
                    ]}
                  >
                    {selected && <Text style={{ color: colors.background, fontWeight: "bold" }}>✓</Text>}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={sharedStyles.itemTitle}>{item.name}</Text>

                    {!!quantity && <Text style={sharedStyles.caption}>{quantity}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Text style={sharedStyles.caption}>Unselected items remain in Checked.</Text>
        </>
      )}

      {items.some((item) => selectedIds.includes(item.id) && item.notes) && (
        <Text style={sharedStyles.caption}>Existing inventory notes are preserved.</Text>
      )}
    </Dialog>
  );
}
