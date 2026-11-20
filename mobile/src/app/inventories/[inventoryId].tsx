import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";

import EmptyState from "@/components/ui/EmptyState";
import InventoryItemRow from "@/components/inventories/InventoryItemRow";
import InventoryItemDialog from "@/components/dialogs/InventoryItemDialog";
import type { InventoryItemDraft } from "@/components/dialogs/InventoryItemDialog";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";

import { useAuth } from "@/context/AuthContext";

import { apiGet, apiPatch, apiPost, apiDelete } from "@/lib/api";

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

type ItemEditor = { mode: "create" } | { mode: "edit"; itemId: string };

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
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();

  const [inventory, setInventory] = useState<InventoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editor, setEditor] = useState<ItemEditor | null>(null);
  const [draft, setDraft] = useState<InventoryItemDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [removingItem, setRemovingItem] = useState<InventoryItem | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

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
    setFormError(null);
    setEditor({ mode: "create" });
  }

  function openEditDialog(item: InventoryItem) {
    setDraft({
      name: item.name,
      quantity: item.quantity?.toString() ?? "",
      unit: item.unit ?? "",
      lowStockThreshold: item.low_stock_threshold?.toString() ?? "",
    });

    setFormError(null);
    setEditor({ mode: "edit", itemId: item.id });
  }

  async function saveItem() {
    if (!inventory || !editor || saving || removing) return;

    const name = draft.name.trim();
    const unit = draft.unit.trim() || null;

    const quantity = draft.quantity.trim() ? Number(draft.quantity) : null;

    const threshold = draft.lowStockThreshold.trim() ? Number(draft.lowStockThreshold) : null;

    if (!name) {
      setFormError("Item name cannot be blank");
      return;
    }

    if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) {
      setFormError("Enter a valid quantity");
      return;
    }

    if (threshold !== null && (!Number.isFinite(threshold) || threshold < 0)) {
      setFormError("Enter a valid low-stock threshold");
      return;
    }

    if (threshold !== null && quantity === null) {
      setFormError("A low-stock threshold requires a quantity");
      return;
    }

    const payload = {
      name,
      quantity,
      unit,
      low_stock_threshold: threshold,
    };

    setSaving(true);
    setFormError(null);

    try {
      const savedItem =
        editor.mode === "create"
          ? await apiPost<InventoryItem>(`/inventories/${inventory.id}/items`, payload)
          : await apiPatch<InventoryItem>(
              `/inventories/${inventory.id}/items/${editor.itemId}`,
              payload,
            );

      setInventory((current) =>
        current?.id === inventory.id
          ? {
              ...current,
              items:
                editor.mode === "create"
                  ? [...current.items, savedItem]
                  : current.items.map((item) => (item.id === savedItem.id ? savedItem : item)),
            }
          : current,
      );

      setEditor(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save item");
    } finally {
      setSaving(false);
    }
  }

  function openRemoveDialog(item: InventoryItem) {
    setRemoveError(null);
    setRemovingItem(item);
  }

  async function removeItem() {
    if (!inventory || !removingItem || removing || saving) return;

    setRemoving(true);
    setRemoveError(null);

    try {
      await apiDelete(`/inventories/${inventory.id}/items/${removingItem.id}`);

      setInventory((current) =>
        current?.id === inventory.id
          ? {
              ...current,
              items: current.items.filter((item) => item.id !== removingItem.id),
            }
          : current,
      );

      setRemovingItem(null);
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Could not remove item");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <Pressable 
        style={styles.backButton}
        onPress={() => {
            if (router.canGoBack()) {
                router.back();
            } else {
                router.replace("/(tabs)/spaces");
            }
        }}
      >
        <View style={{ transform: [{ rotate: "180deg" }]}}>
            <ForwardIcon width={20} height={20} color={colors.muted} />
        </View>
      </Pressable>

      <InventoryItemDialog
        visible={editor !== null}
        title={editor?.mode === "edit" ? "Edit item" : "Add item"}
        draft={draft}
        confirmLabel={editor?.mode === "edit" ? "Save" : "Add"}
        busy={saving}
        error={formError}
        onChange={setDraft}
        onConfirm={saveItem}
        onClose={() => setEditor(null)}
      />

      <MessageDialog
        visible={removingItem !== null}
        title="Remove item?"
        message={`Remove "${removingItem?.name ?? ""}" from this inventory?`}
        confirmLabel="Remove"
        destructive
        busy={removing}
        error={removeError}
        onConfirm={removeItem}
        onClose={() => setRemovingItem(null)}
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
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <InventoryIcon width={36} height={36} color={colors.secondary} />
            </View>

            <Text style={styles.spaceLabel}>{inventory.space_name} / Inventory</Text>
            <Text style={styles.inventoryTitle}>{inventory.name}</Text>

            <Text style={sharedStyles.subtitle}>
              {totalItems} {totalItems === 1 ? "item" : "items"}
              {lowStockCount > 0 && (
                <Text style={{ color: colors.danger }}>{` · ${lowStockCount} low stock`}</Text>
              )}
            </Text>
          </View>

          <View style={sharedStyles.divider} />

          <View style={styles.sectionHeader}>
            <Pressable
              style={[sharedStyles.primaryButton, styles.addButton]}
              onPress={openCreateDialog}
              disabled={saving || removing}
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
                    disabled={saving || removing}
                    onEdit={() => openEditDialog(item)}
                    onRemove={() => openRemoveDialog(item)}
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
  backButton: {
    width: 40,
    height: 40,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  header: {
    gap: 8,
    marginTop: 8,
    marginBottom: 24,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderCool,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  spaceLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.secondary,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  inventoryTitle: {
    fontSize: 36,
    fontWeight: "700",
    color: colors.text,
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
