import { useEffect, useState } from "react";
import type { ScrollView } from "react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Sortable from "react-native-sortables";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import LinkIcon from "@/assets/icons/link.svg";

import EmptyState from "@/components/ui/EmptyState";
import InventoryItemRow from "@/components/inventories/InventoryItemRow";
import InventoryItemDialog from "@/components/dialogs/InventoryItemDialog";
import type { InventoryItemDraft } from "@/components/dialogs/InventoryItemDialog";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import SelectionDialog from "@/components/dialogs/SelectionDialog";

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
  linked_list_id: string | null;
};

type SpaceList = {
  id: string;
  name: string;
}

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

function getInventoryItemKey(item: InventoryItem): string {
  return item.id;
}

export default function InventoryScreen() {
  const { inventoryId, create } = useLocalSearchParams<{ inventoryId: string; create?: string }>();
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const scrollRef = useAnimatedRef<ScrollView>();
  const scrollY = useSharedValue(0);

  const handleScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const compactHeaderStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [120, 180], [0, 1], Extrapolation.CLAMP),
  }));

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

  const [reordering, setReordering] = useState(false);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const [lists, setLists] = useState<SpaceList[]>([]);
  const [linkOpen, setLinkOpen] = useState(false);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [listsLoading, setListsLoading] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const userId = session?.user.id;

  const linkedList = lists.find((list) => list.id === inventory?.linked_list_id);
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

  useEffect(() => {
    if (!inventory) return;

    router.setParams({
      hasLink: inventory.linked_list_id ? "1" : "0",
    });
  }, [inventory?.id, inventory?.linked_list_id, router]);

  useEffect(() => {
    if (
      (create !== "item" && create !== "link" && create !== "unlink") ||
      authLoading ||
      loading
    ) return;

    router.setParams({ create: "" });

    if (!userId || !inventory || error) return;

    if (create === "item") {
      openCreateDialog();
    } else if (create === "link") {
      void openLinkDialog();
    } else {
      setLinkError(null);
      setUnlinkOpen(true);
    }
  }, [create, router, authLoading, loading, userId, inventory, error]);

  useEffect(() => {
    const spaceId = inventory?.space_id;
    if (!spaceId) return;

    let active = true;
    setLists([]);

    apiGet<SpaceList[]>(`/spaces/${spaceId}/lists`)
      .then((data) => { if (active) setLists(data) })
      .catch(() => {});
    
      return () => { active = false;}
  }, [inventory?.space_id]);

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

  async function openLinkDialog() {
    if (!inventory) return;

    setLinkOpen(true);
    setLinkError(null);
    setListsLoading(true);

    try {
      const data = await apiGet<SpaceList[]>(`/spaces/${inventory.space_id}/lists`);
      setLists(data);
    } catch (error) {
      setLists([]);
      setLinkError(error instanceof Error ? error.message : "Could not load lists");
    } finally {
      setListsLoading(false);
    }
  }

  async function updateLinkedList(listId: string | null) {
    if (!inventory || linkBusy) return;

    if (listId === inventory.linked_list_id) {
      setLinkOpen(false);
      return;
    }

    setLinkBusy(true);
    setLinkError(null);

    try {
      const result = await apiPatch<{ linked_list_id: string | null }>(
        `/inventories/${inventory.id}/linked-list`,
        { linked_list_id: listId },
      );

      setInventory((current) => 
        current?.id === inventory.id
          ? { ...current, linked_list_id: result.linked_list_id }
          : current,
      );

      setLinkOpen(false);
      setUnlinkOpen(false);
    } catch (error) {
      setLinkError(error instanceof Error ? error.message : "Could not update link");
    } finally {
      setLinkBusy(false);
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

  async function reorderItems(items: InventoryItem[]) {
    if (!inventory || reordering || saving || removing) return;

    const inventoryId = inventory.id;
    const previousItems = inventory.items;

    setReordering(true);
    setReorderError(null);

    setInventory((current) => (current?.id === inventoryId ? { ...current, items } : current));

    try {
      await apiPatch<void>(`/inventories/${inventoryId}/items/reorder`, {
        item_ids: items.map((item) => item.id),
      });
    } catch {
      setInventory((current) =>
        current?.id === inventoryId ? { ...current, items: previousItems } : current,
      );

      setReorderError("Could not save item order. Previous order restored.");
    } finally {
      setReordering(false);
    }
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.topBar}>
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
          <View style={{ transform: [{ rotate: "180deg" }] }}>
            <ForwardIcon width={20} height={20} color={colors.muted} />
          </View>
        </Pressable>

        <Animated.View style={[styles.compactContent, compactHeaderStyle]}>
          <View style={styles.compactIcon}>
            <InventoryIcon width={26} height={26} color={colors.inventory} />
          </View>

          <View style={styles.compactDetails}>
            <Text style={styles.compactSpace} numberOfLines={1}>
              {inventory?.space_name}
            </Text>

            <Text style={styles.compactTitle} numberOfLines={1}>
              {inventory?.name}
            </Text>

            <Text style={styles.compactCount}>
              {totalItems} {totalItems === 1 ? "item" : "items"}
              {lowStockCount > 0 && (
                <Text style={styles.compactLowStock}>{` · ${lowStockCount} low stock`}</Text>
              )}
            </Text>
          </View>
        </Animated.View>
      </View>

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

      <SelectionDialog
        visible={linkOpen}
        title="Link List"
        options={lists.map((list) => ({
          id: list.id,
          label: list.name,
        }))}
        selectedId={inventory?.linked_list_id}
        loading={listsLoading}
        busy={linkBusy}
        error={linkError}
        emptyMessage="No lists in this Space yet"
        onSelect={(id) => void updateLinkedList(id)}
        onClose={() => setLinkOpen(false)}
      />

      <MessageDialog
        visible={unlinkOpen}
        title={inventory?.linked_list_id ? "Unlink List?" : "No list linked"}
        message={
          inventory?.linked_list_id
            ? "Remove the connection? Both resources and their items will be preserved."
            : "This inventory is not linked to a list."
        }
        confirmLabel={inventory?.linked_list_id ? "Unlink" : "OK"}
        destructive={!!inventory?.linked_list_id}
        busy={linkBusy}
        error={linkError}
        onConfirm={
          inventory?.linked_list_id
            ? () => void updateLinkedList(null)
            : undefined
        }
        onClose={() => setUnlinkOpen(false)}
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
        <Animated.ScrollView
          ref={scrollRef}
          style={styles.inventory}
          contentContainerStyle={styles.inventoryContent}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <InventoryIcon width={36} height={36} color={colors.inventory} />
            </View>

            <Text style={styles.spaceLabel}>{inventory.space_name}</Text>
            <Text style={styles.inventoryTitle}>{inventory.name}</Text>

            <Text style={sharedStyles.subtitle}>
              {totalItems} {totalItems === 1 ? "item" : "items"}
              {lowStockCount > 0 && (
                <Text style={{ color: colors.danger }}>{` · ${lowStockCount} low stock`}</Text>
              )}
            </Text>

            {inventory.linked_list_id && (
              <Pressable
                style={styles.linkedRow}
                disabled={!linkedList}
                onPress={() => {
                  if (linkedList) {
                    router.push({
                      pathname: "/lists/[listId]",
                      params: { listId: linkedList.id },
                    });
                  }
                }}
              >
                <LinkIcon width={17} height={17} color={colors.secondary} />
                <Text style={styles.linkedName} numberOfLines={1}>
                  {linkedList?.name ?? "Linked list"}
                </Text>
              </Pressable>
            )}
          </View>

          <View style={sharedStyles.divider} />

          {reorderError && (
            <Text style={{ color: colors.danger, marginBottom: 12 }}>{reorderError}</Text>
          )}

          {inventory.items.length === 0 ? (
            <EmptyState
              title="Nothing here yet"
              hint="Add your first item"
              onPress={openCreateDialog}
            />
          ) : (
            <View style={styles.itemGroup}>
              <Sortable.Grid
                columns={1}
                data={inventory.items}
                overDrag="none"
                keyExtractor={getInventoryItemKey}
                scrollableRef={scrollRef}
                sortEnabled={!reordering && !saving && !removing}
                dragActivationDelay={300}
                activeItemScale={1.03}
                inactiveItemOpacity={1}
                showDropIndicator
                customHandle
                dropIndicatorStyle={{
                  backgroundColor: "rgba(75, 200, 200, 0.12)",
                  borderColor: colors.secondary,
                  borderRadius: 12,
                }}
                onDragEnd={({ data, fromIndex, toIndex }) => {
                  if (fromIndex !== toIndex) {
                    void reorderItems(data);
                  }
                }}
                renderItem={({ item, index }) => (
                  <View style={styles.draggableItem}>
                    <InventoryItemRow
                      name={item.name}
                      quantity={item.quantity}
                      unit={item.unit}
                      lowStock={isLowStock(item)}
                      divider={index > 0}
                      disabled={saving || removing || reordering}
                      onEdit={() => openEditDialog(item)}
                      onRemove={() => openRemoveDialog(item)}
                    />
                  </View>
                )}
              />
            </View>
          )}
        </Animated.ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  backButton: {
    width: 40,
    height: 40,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 72,
  },
  compactContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  compactIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderCool,
    borderRadius: 12,
  },
  compactDetails: {
    flex: 1,
    gap: 2,
  },
  compactSpace: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.secondary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  compactTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  compactCount: {
    fontSize: 12,
    color: colors.muted,
  },
  compactLowStock: {
    color: colors.danger,
  },
  header: {
    gap: 8,
    marginTop: 8,
    marginBottom: 24,
  },
  linkedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  linkedName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "600",
    color: colors.secondary,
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
  inventory: {
    flex: 1,
  },
  inventoryContent: {
    paddingBottom: 90,
  },
  itemGroup: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingVertical: 4,
  },
  draggableItem: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
});
