import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";

import InventoryIcon from "@/assets/icons/inventory.svg";

import EmptyState from "@/components/ui/EmptyState";
import InventoryItemRow from "@/components/inventories/InventoryItemRow";
import InventoryItemDialog from "@/components/dialogs/InventoryItemDialog";
import type { InventoryItemDraft } from "@/components/dialogs/InventoryItemDialog";
import LoadingIndicator from "@/components/ui/LoadingIndicator";

import { useAuth } from "@/context/AuthContext";

import { apiGet, apiPost } from "@/lib/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type InventoryItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  low_stock_threshold: number | null;
};

type InventoryDetail = {
  id: string;
  space_id: string;
  space_name: string;
  name: string;
  items: InventoryItem[];
};

const emptyDraft: InventoryItemDraft = {
  name: "",
  quantity: "",
  unit: "",
  lowStockThreshold: "",
};

function isLowStock(item: InventoryItem): boolean {
  return (
    item.quantity !== null &&
    item.low_stock_threshold !== null &&
    item.quantity <= item.low_stock_threshold
  );
}

export default function InventoryScreen() {
  const { inventoryId } = useLocalSearchParams<{ inventoryId: string }>();
  const { session, loading: authLoading } = useAuth();

  const [inventory, setInventory] = useState<InventoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState<InventoryItemDraft>(emptyDraft);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const userId = session?.user.id;

  const totalItems = inventory?.items.length ?? 0;
  const lowStockCount = inventory?.items.filter(isLowStock).length ?? 0;

  useEffect(() => {
    let active = true;

    setInventory(null);
    setError(null);

    if (authLoading || !userId || !inventoryId) {
      setLoading(authLoading);
      return;
    }

    setLoading(true);

    apiGet<InventoryDetail>(`/inventories/${inventoryId}`)
      .then((data) => {
        if (active) setInventory(data);
      })
      .catch((error) => {
        if (active) {
          setError(error instanceof Error ? error.message : "Could not load inventory");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [inventoryId, userId, authLoading]);

  function openCreateDialog() {
    setDraft(emptyDraft);
    setAddError(null);
    setCreateOpen(true);
  }

  async function addItem() {
    if (!inventory || adding) return;

    const name = draft.name.trim();
    const unit = draft.unit.trim() || null;

    const quantity = draft.quantity.trim() ? Number(draft.quantity) : null;
    const threshold = draft.lowStockThreshold.trim() ? Number(draft.lowStockThreshold) : null;

    if (!name) {
      setAddError("Item name cannot be blank");
      return;
    }

    if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) {
      setAddError("Enter a valid quantity");
      return;
    }

    if (threshold !== null && (!Number.isFinite(threshold) || threshold < 0)) {
      setAddError("Enter a valid low-stock threshold");
      return;
    }

    if (threshold !== null && quantity === null) {
      setAddError("A low-stock threshold requires a quantity");
      return;
    }

    setAdding(true);
    setAddError(null);

    try {
      const newItem = await apiPost<InventoryItem>(`/inventories/${inventory.id}/items`, {
        name,
        quantity,
        unit,
        low_stock_threshold: threshold,
      });

      setInventory((current) =>
        current?.id === inventory.id ? { ...current, items: [...current.items, newItem] } : current,
      );

      setCreateOpen(false);
    } catch (error) {
      setAddError(error instanceof Error ? error.message : "Could not add item");
    } finally {
      setAdding(false);
    }
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ title: inventory?.name ?? "Inventory" }} />

      <InventoryItemDialog
        visible={createOpen}
        title="Add item"
        draft={draft}
        confirmLabel="Add"
        busy={adding}
        error={addError}
        onChange={setDraft}
        onConfirm={addItem}
        onClose={() => setCreateOpen(false)}
      />

      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <Text style={sharedStyles.subtitle}>{error}</Text>
      ) : !userId ? (
        <Text style={sharedStyles.subtitle}>Sign in to view this inventory.</Text>
      ) : !inventory ? (
        <Text style={sharedStyles.subtitle}>Inventory not found.</Text>
      ) : (
        <>
          <Text style={sharedStyles.subtitle}>{inventory.space_name}</Text>
          <Text style={sharedStyles.title}>{inventory.name}</Text>

          <Text style={sharedStyles.subtitle}>
            {totalItems} {totalItems === 1 ? "item" : "items"}
            {lowStockCount > 0 && (
              <Text style={{ color: colors.danger }}>{` · ${lowStockCount} low stock`}</Text>
            )}
          </Text>

          <View style={sharedStyles.divider} />

          <View style={styles.sectionHeader}>
            <Pressable
              style={[sharedStyles.primaryButton, styles.addButton]}
              onPress={openCreateDialog}
              disabled={adding}
            >
              <Text style={sharedStyles.primaryButtonText}>+ Add item</Text>
            </Pressable>
          </View>

          {inventory.items.length === 0 ? (
            <EmptyState
              title="Nothing here yet"
              hint="Add your first item"
              onPress={openCreateDialog}
            />
          ) : (
            <ScrollView
              style={styles.inventory}
              contentContainerStyle={styles.inventoryContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.itemGroup}>
                {inventory.items.map((item, index) => (
                  <InventoryItemRow
                    key={item.id}
                    name={item.name}
                    quantity={item.quantity}
                    unit={item.unit}
                    lowStock={isLowStock(item)}
                    divider={index > 0}
                  />
                ))}
              </View>
            </ScrollView>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    marginBottom: 16,
  },
  addButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  inventory: {
    flex: 1,
  },
  inventoryContent: {
    paddingBottom: 90,
  },
  itemGroup: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
});
