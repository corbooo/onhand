import { useCallback, useEffect, useState } from "react";
import type { ScrollView } from "react-native";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import InventoryIcon from "@/assets/icons/inventory.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import FolderCard from "@/components/ui/FolderCard";
import InventoryItemDialog from "@/components/dialogs/InventoryItemDialog";
import InventoryItemRow from "@/components/inventories/InventoryItemRow";
import InventoryFolderPanel from "@/components/inventories/InventoryFolderPanel";
import InventorySummary from "@/components/inventories/InventorySummary";
import LinkedResourceCard from "@/components/ui/LinkedResourceCard";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import NameDialog from "@/components/dialogs/NameDialog";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SelectionDialog from "@/components/dialogs/SelectionDialog";
import SortableGroup from "@/components/ui/SortableGroup";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { useInventory } from "@/features/inventories/hooks/useInventory";
import type { InventoryItem, InventoryItemDraft, InventoryFolder } from "@/features/inventories/types";
import { getSpaceLists } from "@/features/lists/api";
import type { ListSummary } from "@/features/lists/types";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type LinkDialog = "link" | "unlink" | null;
type ItemEditor = { mode: "create" } | { mode: "edit"; itemId: string };
type FolderDialog = | { mode: "create" } | { mode: "rename" | "delete"; folder: InventoryFolder };

const ROOT_DESTINATION = "root";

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
  const scrollRef = useAnimatedRef<ScrollView>();
  const folderScrollRef = useAnimatedRef<ScrollView>();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();
  const {
    inventory,
    loading,
    refreshing,
    error,
    refreshError,
    userId,
    busy,
    updateItem,
    saveItem: persistItem,
    removeItem: deleteItem,
    reorderItems,
    updateLinkedList: persistLink,
    saveFolder,
    removeFolder,
    reorderFolders,
  } = useInventory(inventoryId);

  const navigationBusy = busy && !refreshing && refreshError === null;

  const [editor, setEditor] = useState<ItemEditor | null>(null);
  const [draft, setDraft] = useState<InventoryItemDraft>(emptyDraft);
  const [formError, setFormError] = useState<string | null>(null);

  const [movingItem, setMovingItem] = useState<InventoryItem | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const [removingItem, setRemovingItem] = useState<InventoryItem | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const [lists, setLists] = useState<ListSummary[]>([]);
  const [linkDialog, setLinkDialog] = useState<LinkDialog>(null);
  const [listsLoading, setListsLoading] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const [folderDialog, setFolderDialog] = useState<FolderDialog | null>(null);
  const [folderName, setFolderName] = useState("");
  const [folderError, setFolderError] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);

  const activeFolder = inventory?.folders.find((folder) => folder.id === activeFolderId);
  const currentFolderId = activeFolder?.id ?? null;
  const visibleItems = inventory?.items.filter((item) => item.folder_id === currentFolderId) ?? [];
  const rootItems = inventory?.items.filter((item) => item.folder_id === null) ?? [];

  const moveOptions = [
    { id: ROOT_DESTINATION, label: "Inventory root" },
    ...(inventory?.folders ?? []).map((folder) => ({
      id: folder.id,
      label: folder.name,
    })),
  ].filter(
    (option) =>
      option.id !== (movingItem?.folder_id ?? ROOT_DESTINATION),
  );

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

  useFocusEffect(
    useCallback(() => {
      if (!currentFolderId) return;

      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!navigationBusy) {
          setActiveFolderId(null);
          setReorderError(null);
        }
        return true;
      });

      return () => subscription.remove();
    }, [currentFolderId, navigationBusy]),
  );

  function openCreateDialog() {
    if (busy) return;

    setDraft(emptyDraft);
    setFormError(null);
    setEditor({ mode: "create" });
  }

  function openEditDialog(item: InventoryItem) {
    if (busy) return;

    setDraft({
      name: item.name,
      quantity: item.quantity?.toString() ?? "",
      unit: item.unit ?? "",
      lowStockThreshold: item.low_stock_threshold?.toString() ?? "",
    });
    setFormError(null);
    setEditor({ mode: "edit", itemId: item.id });
  }

  function openMoveDialog(item: InventoryItem) {
    if (busy) return;

    setMoveError(null);
    setMovingItem(item);
  }

  async function moveItem(item: InventoryItem, destinationId: string,) {
    if (busy) return;

    setMoveError(null);

    const folderId = destinationId === ROOT_DESTINATION ? null : destinationId;

    try {
      await updateItem(item.id, {
        folder_id: folderId,
      });

      setMovingItem(null);
    } catch (error) {
      setMoveError(error instanceof Error ? error.message : "Could not move item");
    }
  }

  function openFolderDialog(dialog: FolderDialog) {
    if (busy) return;

    setFolderError(null);
    setFolderName(dialog.mode === "create" ? "" : dialog.folder.name);
    setFolderDialog(dialog);
  }

  async function confirmFolder() {
    if (!folderDialog || busy) return;

    setFolderError(null);

    try {
      if (folderDialog.mode === "delete") {
        await removeFolder(folderDialog.folder.id);
      } else {
        await saveFolder(
          folderName.trim(),
          folderDialog.mode === "rename"
            ? folderDialog.folder.id
            : undefined,
        );
      }

      setFolderDialog(null);
    } catch (error) {
      setFolderError(error instanceof Error ? error.message : "Could not save folder");
    }
  }

  async function handleFolderReorder(folders: InventoryFolder[]) {
    if (busy) return;

    setReorderError(null);

    try {
      await reorderFolders(folders.map((folder) => folder.id));
    } catch {
      setReorderError("Could not save folder order. Previous order restored.");
    }
  }

  async function saveItem() {
    if (!inventory || !editor || busy) return;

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
      ...(editor.mode === "create" && {
        folder_id: currentFolderId,
      }),
    };
    setFormError(null);

    const submittedEditor = editor;

    try {
      const request = persistItem(payload, editor.mode === "edit" ? editor.itemId : undefined);

      setEditor(null);

      await request;
    } catch (error) {
      setEditor(submittedEditor);
      setFormError(error instanceof Error ? error.message : "Could not save item");
    }
  }

  async function openLinkDialog() {
    if (!inventory || busy) return;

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
    if (busy) return;

    setLinkError(null);
    setLinkDialog("unlink");
  }

  function closeLinkDialog() {
    setLinkDialog(null);
  }

  async function updateLinkedList(listId: string | null) {
    if (!inventory || busy) return;

    if (listId === inventory.linked_list_id) {
      closeLinkDialog();
      return;
    }

    setLinkError(null);

    try {
      await persistLink(listId);
      closeLinkDialog();
    } catch (error) {
      setLinkError(error instanceof Error ? error.message : "Could not update link");
    }
  }

  function openRemoveDialog(item: InventoryItem) {
    if (busy) return;

    setRemoveError(null);
    setRemovingItem(item);
  }

  async function removeItem() {
    if (!inventory || !removingItem || busy) return;
    setRemoveError(null);

    try {
      await deleteItem(removingItem.id);
      setRemovingItem(null);
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Could not remove item");
    }
  }

  async function handleReorder(items: InventoryItem[], folderId: string | null) {
    if (!inventory || busy) return;

    setReorderError(null);

    try {
      await reorderItems(items, folderId);
    } catch {
      setReorderError("Could not save item order. Previous order restored.");
    }
  }

  useScreenActions(
    inventory && userId && !loading && !error && !activeFolder
      ? [
          {
            id: "add-item",
            label: "Add Item",
            enabled: !busy,
            onPress: openCreateDialog,
          },
          {
            id: "create-folder",
            label: "New Folder",
            enabled: !busy,
            onPress: () => openFolderDialog({ mode: "create" }),
          },
          inventory.linked_list_id
            ? {
                id: "unlink-list",
                label: "Unlink List",
                enabled: !busy,
                onPress: openUnlinkDialog,
              }
            : {
                id: "link-list",
                label: "Link List",
                enabled: !busy,
                onPress: () => void openLinkDialog(),
              },
        ]
      : [],
  );

  function renderItems(items: InventoryItem[], ref: typeof scrollRef, folderId: string | null) {
    const disabled = busy || (folderId === null && !!activeFolder);

    return (
      <View style={sharedStyles.itemGroup}>
        <SortableGroup
          data={items}
          scrollRef={ref}
          disabled={disabled}
          onReorder={(items) => handleReorder(items, folderId)}
          renderItem={(item, index) => (
            <InventoryItemRow
              name={item.name}
              quantity={item.quantity}
              unit={item.unit}
              lowStock={isLowStock(item)}
              divider={index > 0}
              disabled={disabled}
              onEdit={() => openEditDialog(item)}
              onMove={
                inventory?.folders.length
                  ? () => openMoveDialog(item)
                  : undefined
              }
              onRemoveFromFolder={
                item.folder_id !== null
                  ? () => void moveItem(item, ROOT_DESTINATION)
                  : undefined
              }
              onRemove={() => openRemoveDialog(item)}
            />
          )}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      {refreshing && !loading && (
        <Text style={sharedStyles.caption}>
          Connecting...
        </Text>
      )}

      {refreshError && (
        <Text style={sharedStyles.caption}>
          Showing saved data
        </Text>
      )}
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
        busy={busy}
        error={formError}
        onChange={setDraft}
        onConfirm={saveItem}
        onClose={() => setEditor(null)}
      />

      <SelectionDialog
        visible={movingItem !== null}
        title={`Move "${movingItem?.name ?? ""}"`}
        options={moveOptions}
        busy={busy}
        error={moveError}
        onSelect={(id) => { if (movingItem) void moveItem(movingItem, id) }}
        onClose={() => setMovingItem(null)}
      />

      <MessageDialog
        visible={removingItem !== null}
        title="Remove item?"
        message={`Remove "${removingItem?.name ?? ""}" from this inventory?`}
        confirmLabel="Remove"
        destructive
        busy={busy}
        error={removeError}
        onConfirm={removeItem}
        onClose={() => setRemovingItem(null)}
      />

      <NameDialog
        visible={folderDialog !== null && folderDialog.mode !== "delete"}
        title={folderDialog?.mode === "rename" ? "Rename folder" : "New folder"}
        value={folderName}
        confirmLabel={folderDialog?.mode === "rename" ? "Save" : "Create"}
        busy={busy}
        error={folderError}
        onChangeText={setFolderName}
        onConfirm={confirmFolder}
        onClose={() => setFolderDialog(null)}
      />

      <MessageDialog
        visible={folderDialog?.mode === "delete"}
        title="Delete folder?"
        message={
          folderDialog?.mode === "delete"
            ? `Delete "${folderDialog.folder.name}"? Its items will be kept in the inventory.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        busy={busy}
        error={folderError}
        onConfirm={confirmFolder}
        onClose={() => setFolderDialog(null)}
      />

      <SelectionDialog
        visible={linkDialog === "link"}
        title="Link List"
        options={lists.map((list) => ({ id: list.id, label: list.name }))}
        selectedId={inventory?.linked_list_id}
        loading={listsLoading}
        busy={busy}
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
        busy={busy}
        error={linkError}
        onConfirm={
          inventory?.linked_list_id
            ? () => void updateLinkedList(null)
            : undefined
        }
        onClose={closeLinkDialog}
      />

      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <Text style={sharedStyles.subtitle}>{error}</Text>
      ) : !userId ? (
        <Text style={sharedStyles.subtitle}>
          Sign in to view this inventory.
        </Text>
      ) : !inventory ? (
        <Text style={sharedStyles.subtitle}>
          Inventory not found.
        </Text>
      ) : (
        <Animated.ScrollView
          ref={scrollRef}
          style={styles.inventory}
          contentContainerStyle={sharedStyles.scrollContent}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <ResourceHeader
            icon={<InventoryIcon width={22} height={22} color={colors.inventory} />}
            spaceName={inventory.space_name}
            title={inventory.name}
            onLayout={handleHeaderLayout}
          />

          <View style={styles.dashboard}>
            <InventorySummary
              totalItems={totalItems}
              folderCount={inventory.folders.length}
              lowStockCount={lowStockCount}
            />

            {inventory.linked_list_id && (
              <LinkedResourceCard
                label="Linked list"
                name={linkedList?.name ?? "Linked list"}
                onPress={
                  linkedList
                    ? () =>
                        router.push({
                          pathname: "/lists/[listId]",
                          params: { listId: linkedList.id },
                        })
                    : undefined
                }
              />
            )}
          </View>

          {!activeFolder && reorderError && (
            <Text style={[sharedStyles.errorText, { marginBottom: spacing.md }]}>
              {reorderError}
            </Text>
          )}

          {inventory.folders.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeading}>
                <Text style={sharedStyles.sectionTitle}>Folders</Text>
                <Text style={sharedStyles.caption}>
                  {inventory.folders.length}
                </Text>
              </View>

              <SortableGroup
                data={inventory.folders}
                columns={2}
                gap={spacing.sm}
                scrollRef={scrollRef}
                disabled={busy || !!activeFolder}
                onReorder={handleFolderReorder}
                renderItem={(folder) => (
                  <FolderCard
                    name={folder.name}
                    itemCount={inventory.items.filter((item) => item.folder_id === folder.id).length}
                    disabled={busy || !!activeFolder}
                    navigationDisabled={navigationBusy || !!activeFolder}
                    onOpen={() => {
                      setReorderError(null);
                      setActiveFolderId(folder.id);
                    }}
                    onRename={() => openFolderDialog({ mode: "rename", folder })}
                    onDelete={() => openFolderDialog({ mode: "delete", folder })}
                  />
                )}
              />
            </View>
          )}

          {inventory.items.length === 0 && inventory.folders.length === 0 && (
            <EmptyState
              title="Nothing here yet"
              hint="Add your first item"
              onPress={openCreateDialog}
            />
          )}

          {rootItems.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeading}>
                <Text style={sharedStyles.sectionTitle}>All Items</Text>
                <Text style={sharedStyles.caption}>
                  {rootItems.length}
                </Text>
              </View>

              {renderItems(rootItems, scrollRef, null)}
            </View>
          )}
        </Animated.ScrollView>
      )}

      {activeFolder && (
        <InventoryFolderPanel
          name={activeFolder.name}
          itemCount={visibleItems.length}
          scrollRef={folderScrollRef}
          busy={busy}
          navigationDisabled={navigationBusy}
          onAdd={openCreateDialog}
          onClose={() => {
            setActiveFolderId(null);
            setReorderError(null);
          }}
        >
          {reorderError && (
            <Text style={sharedStyles.errorText}>
              {reorderError}
            </Text>
          )}

          {!movingItem && moveError && (
            <Text style={sharedStyles.errorText}>
              {moveError}
            </Text>
          )}

          {visibleItems.length > 0 ? (
            renderItems(
              visibleItems,
              folderScrollRef,
              activeFolder.id,
            )
          ) : (
            <EmptyState
              title="Empty folder"
              hint="Add items to this folder"
            />
          )}
        </InventoryFolderPanel>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dashboard: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionHeading: {
    ...sharedStyles.row,
    gap: spacing.sm,
  },
  section: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  inventory: {
    flex: 1,
  },
});
