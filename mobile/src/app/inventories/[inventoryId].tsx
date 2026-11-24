import { useEffect, useState } from "react";
import type { ScrollView } from "react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import Sortable from "react-native-sortables";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import LinkIcon from "@/assets/icons/link.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import InventoryItemDialog from "@/components/dialogs/InventoryItemDialog";
import type { InventoryItemDraft } from "@/components/dialogs/InventoryItemDialog";
import InventoryItemRow from "@/components/inventories/InventoryItemRow";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SelectionDialog from "@/components/dialogs/SelectionDialog";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { useInventory } from "@/features/inventories/hooks/useInventory";
import type { InventoryItem } from "@/features/inventories/types";
import { getSpaceLists } from "@/features/lists/api";
import type { ListSummary } from "@/features/lists/types";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, radius, spacing } from "@/theme/tokens";

type LinkDialog = "link" | "unlink" | null;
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
  const { inventoryId } = useLocalSearchParams<{ inventoryId: string }>();
  const router = useRouter();
  const scrollRef = useAnimatedRef<ScrollView>();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();
  const {
    inventory,
    loading,
    error,
    userId,
    saving,
    removing,
    reordering,
    saveItem: persistItem,
    removeItem: deleteItem,
    reorderItems: persistOrder,
    updateLinkedList: persistLink,
  } = useInventory(inventoryId);

  const [editor, setEditor] = useState<ItemEditor | null>(null);
  const [draft, setDraft] = useState<InventoryItemDraft>(emptyDraft);
  const [formError, setFormError] = useState<string | null>(null);

  const [removingItem, setRemovingItem] = useState<InventoryItem | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const [lists, setLists] = useState<ListSummary[]>([]);
  const [linkDialog, setLinkDialog] = useState<LinkDialog>(null);
  const [listsLoading, setListsLoading] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const linkedList = lists.find((list) => list.id === inventory?.linked_list_id);
  const totalItems = inventory?.items.length ?? 0;
  const lowStockCount = inventory?.items.filter(isLowStock).length ?? 0;
  const stockSummary = (
    <>
      {totalItems} {totalItems === 1 ? "item" : "items"}
      {lowStockCount > 0 && (
        <Text style={{ color: colors.danger }}>{` · ${lowStockCount} low stock`}</Text>
      )}
    </>
  );

  useEffect(() => {
    const spaceId = inventory?.space_id;
    if (!spaceId) return;

    let active = true;
    setLists([]);

    getSpaceLists(spaceId)
      .then((data) => {
        if (active) setLists(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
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

    const payload = { name, quantity, unit, low_stock_threshold: threshold };
    setFormError(null);

    try {
      await persistItem(payload, editor.mode === "edit" ? editor.itemId : undefined);
      setEditor(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save item");
    }
  }

  async function openLinkDialog() {
    if (!inventory) return;
    setLinkDialog("link");
    setLinkError(null);
    setListsLoading(true);

    try {
      const data = await getSpaceLists(inventory.space_id);
      setLists(data);
    } catch (error) {
      setLists([]);
      setLinkError(error instanceof Error ? error.message : "Could not load lists");
    } finally {
      setListsLoading(false);
    }
  }

  function openUnlinkDialog() {
    setLinkError(null);
    setLinkDialog("unlink");
  }

  function closeLinkDialog() {
    setLinkDialog(null);
  }

  async function updateLinkedList(listId: string | null) {
    if (!inventory || linkBusy) return;
    if (listId === inventory.linked_list_id) {
      closeLinkDialog();
      return;
    }

    setLinkBusy(true);
    setLinkError(null);
    try {
      await persistLink(inventory.id, listId);
      closeLinkDialog();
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
    setRemoveError(null);

    try {
      await deleteItem(removingItem.id);
      setRemovingItem(null);
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Could not remove item");
    }
  }

  async function reorderItems(items: InventoryItem[]) {
    if (!inventory || reordering || saving || removing) return;
    setReorderError(null);

    try {
      await persistOrder(items);
    } catch {
      setReorderError("Could not save item order. Previous order restored.");
    }
  }

  useScreenActions(
    inventory && userId && !loading && !error
      ? [
          {
            label: "Add Item",
            onPress: openCreateDialog,
          },
          inventory.linked_list_id
            ? {
                label: "Unlink List",
                enabled: !linkBusy,
                onPress: openUnlinkDialog,
              }
            : {
                label: "Link List",
                enabled: !linkBusy,
                onPress: () => void openLinkDialog(),
              },
        ]
      : [],
  );

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <CollapsibleTopBar
        leading={<SpaceBackButton />}
        icon={<InventoryIcon width={26} height={26} color={colors.inventory} />}
        label={inventory?.space_name}
        title={inventory?.name}
        summary={stockSummary}
        animatedStyle={compactHeaderStyle}
      />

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
        visible={linkDialog === "link"}
        title="Link List"
        options={lists.map((list) => ({ id: list.id, label: list.name }))}
        selectedId={inventory?.linked_list_id}
        loading={listsLoading}
        busy={linkBusy}
        error={linkError}
        emptyMessage="No lists in this Space yet"
        onSelect={(id) => void updateLinkedList(id)}
        onClose={closeLinkDialog}
      />

      <MessageDialog
        visible={linkDialog === "unlink"}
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
        onConfirm={inventory?.linked_list_id ? () => void updateLinkedList(null) : undefined}
        onClose={closeLinkDialog}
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
          <ResourceHeader
            icon={<InventoryIcon width={22} height={22} color={colors.inventory} />}
            spaceName={inventory.space_name}
            title={inventory.name}
            summary={stockSummary}
            onLayout={handleHeaderLayout}
          />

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
              <LinkIcon width={18} height={18} color={colors.muted} />
              <Text style={sharedStyles.subtitle}>Linked list</Text>
              <Text style={styles.linkedName}>{linkedList?.name ?? "Linked list"}</Text>
              <ForwardIcon width={14} height={14} color={colors.secondary} />
            </Pressable>
          )}

          <View style={sharedStyles.divider} />

          {reorderError && (
            <Text style={[sharedStyles.errorText, { marginBottom: spacing.md }]}>
              {reorderError}
            </Text>
          )}

          {inventory.items.length === 0 ? (
            <EmptyState
              title="Nothing here yet"
              hint="Add your first item"
              onPress={openCreateDialog}
            />
          ) : (
            <View style={sharedStyles.itemGroup}>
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
                  backgroundColor: colors.selection,
                  borderColor: colors.secondary,
                  borderRadius: radius.lg,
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
  linkedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: layout.touchTarget,
  },
  linkedName: {
    flex: 1,
    fontSize: fontSize.body,
    fontWeight: "600",
    color: colors.secondary,
    textAlign: "right",
  },
  inventory: {
    flex: 1,
  },
  inventoryContent: {
    paddingBottom: 90,
  },
  draggableItem: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
  },
});
