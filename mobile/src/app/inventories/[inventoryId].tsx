import { useCallback, useState } from "react";
import type { ScrollView } from "react-native";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import DragIcon from "@/assets/icons/drag.svg";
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
import { useInventoryLink } from "@/features/inventories/hooks/useInventoryLink";
import type { InventoryItem, InventoryItemDraft, InventoryFolder } from "@/features/inventories/types";
import { EMPTY_DRAFT, isLowStock, parseInventoryDraft, toInventoryDraft } from "@/features/inventories/utils";

import { getErrorMessage } from "@/lib/errors";
import { useConfirmation } from "@/hooks/useConfirmation";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ItemEditor = { mode: "create" } | { mode: "edit"; itemId: string };
type FolderDialog = { mode: "create" } | { mode: "rename" | "delete"; folder: InventoryFolder };

const ROOT_DESTINATION = "root";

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
  const [draft, setDraft] = useState<InventoryItemDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);

  const [movingItem, setMovingItem] = useState<InventoryItem | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const [reorderError, setReorderError] = useState<string | null>(null);
  const removal = useConfirmation<InventoryItem>(
    busy || !inventory,
    (item) => deleteItem(item.id),
    "Could not remove item",
  );

  const [folderDialog, setFolderDialog] = useState<FolderDialog | null>(null);
  const [folderName, setFolderName] = useState("");
  const [folderError, setFolderError] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);

  const spaceId = inventory?.space_id;

  const link = useInventoryLink(inventory, busy, persistLink);
  const { linkedListId } = link;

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
  ].filter((option) => option.id !== (movingItem?.folder_id ?? ROOT_DESTINATION));

  const totalItems = inventory?.items.length ?? 0;
  const lowStockCount = inventory?.items.filter(isLowStock).length ?? 0;
  const stockSummary = (
    <>
      {totalItems} {totalItems === 1 ? "item" : "items"}
      {lowStockCount > 0 && <Text style={{ color: colors.danger }}>{` · ${lowStockCount} low stock`}</Text>}
    </>
  );

  function openFolder(folderId: string) {
    setReorderError(null);
    setActiveFolderId(folderId);
  }

  const closeFolder = useCallback(() => {
    setActiveFolderId(null);
    setReorderError(null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!currentFolderId) return;

      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!navigationBusy) closeFolder();

        return true;
      });

      return () => subscription.remove();
    }, [currentFolderId, navigationBusy, closeFolder]),
  );

  function openItemEditor(item?: InventoryItem) {
    if (busy) return;

    setFormError(null);
    setDraft(item ? toInventoryDraft(item) : EMPTY_DRAFT);
    setEditor(item ? { mode: "edit", itemId: item.id } : { mode: "create" });
  }

  function openMoveDialog(item: InventoryItem) {
    if (busy) return;

    setMoveError(null);
    setMovingItem(item);
  }

  async function moveItem(item: InventoryItem, destinationId: string) {
    if (busy) return;

    setMoveError(null);

    const folderId = destinationId === ROOT_DESTINATION ? null : destinationId;

    try {
      await updateItem(item.id, {
        folder_id: folderId,
      });

      setMovingItem(null);
    } catch (error) {
      setMoveError(getErrorMessage(error, "Could not move item"));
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
        await saveFolder(folderName.trim(), folderDialog.mode === "rename" ? folderDialog.folder.id : undefined);
      }

      setFolderDialog(null);
    } catch (error) {
      setFolderError(getErrorMessage(error, "Could not save folder"));
    }
  }

  async function handleFolderReorder(folders: InventoryFolder[]) {
    if (busy) return;

    setReorderError(null);

    try {
      await reorderFolders(folders.map((folder) => folder.id));
    } catch (error) {
      setReorderError(getErrorMessage(error, "Could not save folder order."));
    }
  }

  async function saveItem() {
    if (!inventory || !editor || busy) return;

    setFormError(null);

    const submittedEditor = editor;

    try {
      const payload = {
        ...parseInventoryDraft(draft),
        ...(editor.mode === "create" && { folder_id: currentFolderId }),
      };

      const request = persistItem(payload, editor.mode === "edit" ? editor.itemId : undefined);

      setEditor(null);

      await request;
    } catch (error) {
      setEditor(submittedEditor);
      setFormError(getErrorMessage(error, "Could not save item"));
    }
  }

  async function handleReorder(items: InventoryItem[], folderId: string | null) {
    if (!inventory || busy) return;

    setReorderError(null);

    try {
      await reorderItems(items, folderId);
    } catch (error) {
      setReorderError(getErrorMessage(error, "Could not save item order."));
    }
  }

  useScreenActions(
    inventory && userId && !loading && !error && !activeFolder
      ? [
          {
            id: "add-item",
            label: "Add Item",
            enabled: !busy,
            onPress: () => openItemEditor(),
          },
          {
            id: "create-folder",
            label: "New Folder",
            enabled: !busy,
            onPress: () => openFolderDialog({ mode: "create" }),
          },
          {
            id: linkedListId ? "unlink-list" : "link-list",
            label: linkedListId ? "Unlink List" : "Link List",
            enabled: !busy,
            onPress: () => link.open(linkedListId ? "unlink" : "link"),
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
              onEdit={() => openItemEditor(item)}
              onMove={inventory?.folders.length ? () => openMoveDialog(item) : undefined}
              onRemoveFromFolder={item.folder_id !== null ? () => void moveItem(item, ROOT_DESTINATION) : undefined}
              onRemove={() => removal.open(item)}
            />
          )}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <CollapsibleTopBar
        leading={<SpaceBackButton />}
        icon={<InventoryIcon width={26} height={26} color={colors.inventory} />}
        label={inventory?.space_name}
        title={inventory?.name}
        summary={stockSummary}
        connection={
          userId
            ? {
                refreshing,
                refreshError,
                ready: !!inventory && !loading && !error,
              }
            : undefined
        }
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
        onSelect={(id) => {
          if (movingItem) void moveItem(movingItem, id);
        }}
        onClose={() => setMovingItem(null)}
      />

      <MessageDialog
        visible={removal.target !== null}
        title="Remove item?"
        message={`Remove "${removal.target?.name ?? ""}" from this inventory?`}
        confirmLabel="Remove"
        destructive
        busy={busy}
        error={removal.error}
        onConfirm={removal.confirm}
        onClose={removal.close}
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
        visible={link.dialog === "link"}
        title="Link List"
        options={link.options}
        selectedId={linkedListId}
        loading={link.loading}
        busy={busy}
        error={link.selectionError}
        emptyMessage={link.listsUnavailable ? "Lists are unavailable" : "No lists in this Space yet"}
        onSelect={link.update}
        onClose={link.close}
      />

      <MessageDialog
        visible={link.dialog === "unlink"}
        title={linkedListId ? "Unlink List?" : "No list linked"}
        message={
          linkedListId
            ? "Remove the connection? Both resources and their items will be preserved."
            : "This inventory is not linked to a list."
        }
        confirmLabel={linkedListId ? "Unlink" : "OK"}
        destructive={!!linkedListId}
        busy={busy}
        error={link.error}
        onConfirm={linkedListId ? () => link.update(null) : undefined}
        onClose={link.close}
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

            {linkedListId && (
              <LinkedResourceCard
                label="Linked list"
                name={link.linkedListName}
                onPress={() =>
                  router.push({
                    pathname: "/lists/[listId]",
                    params: { listId: linkedListId },
                  })
                }
              />
            )}
          </View>

          {!activeFolder && reorderError && (
            <Text style={[sharedStyles.errorText, { marginBottom: spacing.md }]}>{reorderError}</Text>
          )}

          {inventory.folders.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeading}>
                <Text style={sharedStyles.sectionTitle}>Folders</Text>
                <Text style={sharedStyles.caption}>{inventory.folders.length}</Text>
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
                    onOpen={() => openFolder(folder.id)}
                    onRename={() => openFolderDialog({ mode: "rename", folder })}
                    onDelete={() => openFolderDialog({ mode: "delete", folder })}
                  />
                )}
              />
            </View>
          )}

          {inventory.items.length === 0 && inventory.folders.length === 0 && (
            <EmptyState title="Nothing here yet" hint="Add your first item" onPress={() => openItemEditor()} />
          )}

          {rootItems.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeading}>
                <Text style={sharedStyles.sectionTitle}>All Items</Text>
                <Text style={sharedStyles.caption}>{rootItems.length}</Text>

                {rootItems.length > 1 && !busy && (
                  <View style={styles.reorderHint}>
                    <DragIcon width={14} height={14} color={colors.muted} />
                    <Text style={sharedStyles.caption}>Hold to reorder</Text>
                  </View>
                )}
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
          onAdd={() => openItemEditor()}
          onClose={closeFolder}
        >
          {reorderError && <Text style={sharedStyles.errorText}>{reorderError}</Text>}

          {!movingItem && moveError && <Text style={sharedStyles.errorText}>{moveError}</Text>}

          {visibleItems.length > 0 ? (
            renderItems(visibleItems, folderScrollRef, activeFolder.id)
          ) : (
            <EmptyState title="Empty folder" hint="Add items to this folder" />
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
  reorderHint: {
    ...sharedStyles.row,
    marginLeft: "auto",
    gap: spacing.xs,
  },
  section: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  inventory: {
    flex: 1,
  },
});
