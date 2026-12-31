import LoadError from "@/components/ui/LoadError";
import { useCallback, useRef, useState } from "react";
import { Pressable, Text, View, type ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown, useAnimatedRef } from "react-native-reanimated";
import { useLocalSearchParams, useFocusEffect, useRouter } from "expo-router";

import { AddToListIcon, InventoryIcon, MoveIcon, RemoveIcon, SelectAllIcon, TrashIcon, AddIcon, ShareIcon } from "@/icons";

import MessageDialog from "@/components/dialogs/MessageDialog";
import SelectionDialog from "@/components/dialogs/SelectionDialog";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";
import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import type { DropdownAction } from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import FolderCard from "@/components/ui/FolderCard";
import LinkedResourceCards from "@/components/ui/LinkedResourceCards";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SectionHeading from "@/components/ui/SectionHeading";
import { ReorderProvider } from "@/context/ReorderContext";
import SortableGroup from "@/components/ui/SortableGroup";

import ImportDialog from "@/features/items/exchange/ImportDialog";
import ExportDialog from "@/features/items/exchange/ExportDialog";
import ItemDetailsSheet from "@/features/items/components/ItemDetailsSheet";
import ResourceSearch from "@/features/items/components/ResourceSearching";
import { useItemEditor } from "@/features/items/hooks/useItemEditor";
import { useResourceSearch } from "@/features/items/hooks/useResourceSearch";
import { formatQuantity } from "@/features/items/utils";
import InventoryFolderDialogs from "@/features/inventories/components/InventoryFolderDialogs";
import InventoryFolderPanel from "@/features/inventories/components/InventoryFolderPanel";
import InventoryItemDialog from "@/features/inventories/components/InventoryItemDialog";
import InventoryItemRow from "@/features/inventories/components/InventoryItemRow";
import InventoryRestockDialog from "@/features/inventories/components/InventoryRestockDialog";
import InventorySummary from "@/features/inventories/components/InventorySummary";
import { useInventory } from "@/features/inventories/hooks/useInventory";
import { useInventoryFolders } from "@/features/inventories/hooks/useInventoryFolders";
import { useInventoryRestock } from "@/features/inventories/hooks/useInventoryRestock";
import type { InventoryItem } from "@/features/inventories/types";
import { EMPTY_DRAFT, isLowStock, parseInventoryDraft, toInventoryDraft } from "@/features/inventories/utils";
import LowStockDialog from "@/features/inventories/components/LowStockDialog";
import ResourceConnectionDialogs from "@/features/spaces/components/ResourceConnectionDialogs";
import { useResourceConnections } from "@/features/spaces/hooks/useResourceConnections";
import ResourceMenu, { useResourceAccent } from "@/features/spaces/components/ResourceMenu";
import { usePinnedResources } from "@/context/PinnedResourcesContext";

import { useScreenActions } from "@/context/MenuContext";
import { useConfirmation } from "@/hooks/useConfirmation";

import { getErrorMessage } from "@/lib/errors";

import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function InventoryScreen() {
  const { colors, sharedStyles } = useTheme();

  const { inventoryId } = useLocalSearchParams<{ inventoryId: string }>();
  const accent = useResourceAccent("inventory", inventoryId);
  const router = useRouter();
  const scrollRef = useAnimatedRef<ScrollView>();
  const folderScrollRef = useAnimatedRef<ScrollView>();
  const { handleScroll, handleHeaderLayout, collapseProgress, resetScroll } = useCollapsibleTopBar();
  const inventoryState = useInventory(inventoryId);
  const {
    inventory,
    loading,
    refresh,
    refreshing,
    error,
    refreshError,
    userId,
    busy,
    mutating,
    updateItem,
    createItem: persistItem,
    importItems,
    removeItem: deleteItem,
    moveItems,
    removeItems,
    updateLink: persistLink,
    confirmMatch,
    restockItem,
  } = inventoryState;

  const navigationBusy = mutating;

  const folders = useInventoryFolders(inventoryState);
  const { activeFolder, visibleItems, rootItems } = folders;

  const [selectedIds, setSelectedIds] = useState<Set<string> | null>(null);
  const selecting = selectedIds !== null;
  const selectedItems = visibleItems.filter((item) => selectedIds?.has(item.id));
  useFocusEffect(
    useCallback(() => {
      setSelectedIds(null);
      setBulkMoveOpen(false);
      setBulkMoveError(null);
    }, [inventoryId, folders.currentFolderId]),
  );

  const { searchOpen, openSearch, closeSearch } = useResourceSearch(resetScroll);

  const [exchange, setExchange] = useState<"import" | "export" | null>(null);
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);
  const [bulkMoveError, setBulkMoveError] = useState<string | null>(null);
  const bulkMoving = useRef(false);
  const moveDestinations = [
    { id: "root", label: "Inventory root" },
    ...(inventory?.folders ?? []).map((folder) => ({ id: folder.id, label: folder.name })),
  ].filter((option) => option.id !== (folders.currentFolderId ?? "root"));

  const pins = usePinnedResources();
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const focusedItem = inventory?.items.find((item) => item.id === focusedItemId) ?? null;

  const editor = useItemEditor({
    disabled: busy || !inventory,
    emptyDraft: EMPTY_DRAFT,
    toDraft: toInventoryDraft,
    parseDraft: parseInventoryDraft,
    create: (input, catalogId) => persistItem({ ...input, folder_id: folders.currentFolderId }, catalogId),
    update: updateItem,
  });

  const removal = useConfirmation<InventoryItem>(busy || !inventory, (item) => deleteItem(item.id), "Could not remove item");
  const bulkRemoval = useConfirmation<string[]>(
    busy || !inventory,
    async (ids) => {
      await removeItems(ids);
      cancelSelection();
    },
    "Could not remove selected items",
  );

  const linkedLists = inventory?.linked_lists ?? [];
  const connections = useResourceConnections(inventory, "list", linkedLists, busy, persistLink);
  const restock = useInventoryRestock(busy, linkedLists, restockItem);

  const totalItems = inventory?.items.length ?? 0;

  const [lowStockOpen, setLowStockOpen] = useState(false);
  const lowStockItems = inventory?.items.filter(isLowStock) ?? [];
  const lowStockCount = lowStockItems.length;
  const stockSummary = (
    <>
      {totalItems} {totalItems === 1 ? "item" : "items"}
      {lowStockCount > 0 && <Text style={{ color: colors.danger }}>{` · ${lowStockCount} low stock`}</Text>}
    </>
  );

  useScreenActions(
    inventory && userId && !loading && !error && !activeFolder && !selecting && !searchOpen
      ? [
          { id: "add-item", label: "Add Item", enabled: !busy, onPress: () => editor.open() },
          { id: "create-folder", label: "New Folder", enabled: !busy, onPress: () => folders.openFolderDialog({ mode: "create" }) },
          ...connections.actions,
        ]
      : [],
    { hideDock: searchOpen },
  );

  function startSelection(id?: string) {
    if (busy) return;

    setFocusedItemId(null);
    setSelectedIds(id ? new Set([id]) : new Set());
  }

  function cancelSelection() {
    setSelectedIds(null);
  }

  function toggleSelection(id: string) {
    if (busy) return;

    setSelectedIds((current) => {
      if (!current) return current;

      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  function toggleSelectAll() {
    if (busy) return;
    setSelectedIds(selectedItems.length === visibleItems.length ? new Set() : new Set(visibleItems.map((item) => item.id)));
  }

  function getItemActions(item: InventoryItem): DropdownAction[] {
    return [
      ...(linkedLists.length > 0
        ? [{ label: "Add to list", icon: <AddToListIcon width={20} height={20} color={colors.primary} />, onPress: () => restock.open(item) }]
        : []),
      ...(inventory?.folders.length
        ? [{ label: "Move to...", icon: <MoveIcon width={20} height={20} color={colors.folder} />, onPress: () => folders.openMoveDialog(item) }]
        : []),
      ...(item.folder_id !== null
        ? [
            {
              label: "Remove from folder",
              icon: <RemoveIcon width={20} height={20} color={colors.folder} />,
              onPress: () => void folders.moveToRoot(item),
            },
          ]
        : []),
    ];
  }

  async function moveSelectedItems(destinationId: string) {
    if (busy || bulkMoving.current || selectedItems.length === 0) {
      return;
    }

    bulkMoving.current = true;
    setBulkMoveError(null);

    try {
      const ids = selectedItems.map((item) => item.id);

      await moveItems(ids, destinationId === "root" ? null : destinationId);

      setBulkMoveOpen(false);
      cancelSelection();
    } catch (error) {
      setBulkMoveError(getErrorMessage(error, "Could not move selected items"));
    } finally {
      bulkMoving.current = false;
    }
  }

  function getItemDetails(item: InventoryItem) {
    const folder = inventory?.folders.find((folder) => folder.id === item.folder_id);

    return [
      ...(item.low_stock_threshold !== null ? [{ label: "Low-stock threshold", value: formatQuantity(item.low_stock_threshold, item.unit) }] : []),
      ...(folder ? [{ label: "Folder", value: folder.name }] : []),
    ];
  }

  function renderItemsHeading(items: InventoryItem[], folderId: string | null) {
    if (selecting && folderId === folders.currentFolderId) {
      if (selecting && folderId === folders.currentFolderId) {
        const unavailable = busy || selectedItems.length === 0;
        const moveDisabled = unavailable || moveDestinations.length === 0;

        return (
          <View style={sharedStyles.section}>
            <SectionHeading
              title={`${selectedItems.length} selected`}
              action={
                <View style={sharedStyles.rowMedium}>
                  <Pressable disabled={busy} onPress={toggleSelectAll}>
                    <Text style={sharedStyles.actionText}>{selectedItems.length === items.length ? "Deselect all" : "Select all"}</Text>
                  </Pressable>

                  <Pressable disabled={busy} onPress={cancelSelection}>
                    <Text style={sharedStyles.dangerText}>Cancel</Text>
                  </Pressable>
                </View>
              }
            />

            <Animated.View
              entering={FadeInDown.duration(180).withInitialValues({ opacity: 0, transform: [{ translateY: 6 }] })}
              style={sharedStyles.rowSmall}
            >
              <Pressable
                disabled={moveDisabled}
                onPress={() => {
                  setBulkMoveError(null);
                  setBulkMoveOpen(true);
                }}
                style={[
                  sharedStyles.button,
                  sharedStyles.rowSmall,
                  sharedStyles.outline,
                  { flex: 1, backgroundColor: colors.spaceSurface },
                  moveDisabled && sharedStyles.disabled,
                ]}
              >
                <MoveIcon width={20} height={20} color={colors.secondary} />

                <Text style={sharedStyles.actionText}>Move</Text>
              </Pressable>

              <Pressable
                disabled={unavailable}
                onPress={() => bulkRemoval.open(selectedItems.map((item) => item.id))}
                style={[
                  sharedStyles.button,
                  sharedStyles.rowSmall,
                  sharedStyles.outline,
                  { flex: 1, backgroundColor: colors.dangerSurface },
                  unavailable && sharedStyles.disabled,
                ]}
              >
                <TrashIcon width={20} height={20} color={colors.danger} />

                <Text style={sharedStyles.dangerText}>Remove</Text>
              </Pressable>
            </Animated.View>
          </View>
        );
      }
    }

    return <SectionHeading title="Items" count={items.length} />;
  }

  function renderItems(items: InventoryItem[], ref: typeof scrollRef, folderId: string | null) {
    const disabled = busy || selecting || (folderId === null && !!activeFolder);
    const selectingGroup = selecting && folderId === folders.currentFolderId;

    return (
      <View style={[sharedStyles.itemGroup, sharedStyles.outline, { borderColor: folderId === null ? colors.inventoryBorder : colors.folderBorder }]}>
        <SortableGroup
          data={items}
          scrollRef={ref}
          disabled={disabled}
          holdToReorder
          onReorder={(items) => folders.reorderVisibleItems(items, folderId)}
          renderItem={(item, index) => (
            <InventoryItemRow
              name={item.name}
              quantity={item.quantity}
              unit={item.unit}
              notes={item.notes}
              lowStock={isLowStock(item)}
              divider={index > 0}
              selected={selectingGroup ? selectedIds.has(item.id) : undefined}
              reorderable={items.length > 1 && !disabled}
              onOpen={() => {
                if (selectingGroup) {
                  toggleSelection(item.id);
                } else if (!selecting) {
                  setFocusedItemId(item.id);
                }
              }}
              onLongPress={
                !busy && folderId === folders.currentFolderId
                  ? () => {
                      if (!selecting) startSelection(item.id);
                    }
                  : undefined
              }
            />
          )}
        />
      </View>
    );
  }

  const dialogState = { busy: mutating, disabled: busy || !inventory };

  const resourceHeader = inventory && (
    <ResourceHeader
      icon={<InventoryIcon width={38} height={38} color={accent.color} />}
      spaceName={inventory.space_name}
      title={inventory.name}
      resourceType={searchOpen ? undefined : "inventory"}
      dimmed={selecting}
      onLayout={searchOpen ? undefined : handleHeaderLayout}
      onSearch={searchOpen ? undefined : openSearch}
    />
  );

  return (
    <ReorderProvider>
      <SafeAreaView style={sharedStyles.screen}>
        <CollapsibleTopBar
          leading={<SpaceBackButton spaceId={inventory?.space_id} onBack={searchOpen ? closeSearch : undefined} />}
          trailing={
            searchOpen ? (
              <View style={sharedStyles.iconTarget} />
            ) : (
              inventory && (
                <ResourceMenu
                  resource={{ id: inventory.id, name: inventory.name, space_id: inventory.space_id, type: "inventory" }}
                  actions={[
                    {
                      label: "Import items",
                      icon: <AddIcon width={20} height={20} color={colors.primary} />,
                      disabled: busy || selecting || !!activeFolder,
                      onPress: () => setExchange("import"),
                    },
                    {
                      label: "Export items",
                      icon: <ShareIcon width={20} height={20} color={colors.muted} />,
                      disabled: busy || selecting || !!activeFolder || inventory.items.length === 0,
                      onPress: () => setExchange("export"),
                    },
                    {
                      label: "Select items",
                      icon: <SelectAllIcon width={20} height={20} color={colors.secondary} />,
                      disabled: busy || selecting || rootItems.length === 0,
                      onPress: () => startSelection(),
                    },
                  ]}
                />
              )
            )
          }

          icon={<InventoryIcon width={26} height={26} color={accent.color} />}
          label={inventory?.space_name}
          title={searchOpen ? undefined : inventory?.name}
          summary={stockSummary}
          connection={
            userId
              ? {
                  refreshing: refreshing || pins.refreshing,
                  refreshError: refreshError ?? pins.refreshError,
                  error: error ?? pins.error,
                  editingDisabled: !!(error || refreshError),
                  ready: !!inventory && !loading && !pins.loading,
                }
              : undefined
          }
          collapseProgress={collapseProgress}
        />

        {inventory && exchange === "import" && (
          <ImportDialog
            key={inventory.id}
            resourceType="inventory"
            existingNames={inventory.items.map((item) => item.name)}
            folders={inventory.folders}
            disabled={busy}
            onImport={importItems}
            onClose={() => setExchange(null)}
          />
        )}
        {inventory && exchange === "export" && (
          <ExportDialog
            key={inventory.id}
            resourceType="inventory"
            name={inventory.name}
            items={inventory.items}
            folders={inventory.folders}
            disabled={busy}
            onClose={() => setExchange(null)}
          />
        )}

        <LowStockDialog
          visible={lowStockOpen}
          items={lowStockItems}
          folders={inventory?.folders ?? []}
          onSelect={setFocusedItemId}
          onClose={() => setLowStockOpen(false)}
        />

        <ItemDetailsSheet
          item={focusedItem}
          resourceType="inventory"
          status={focusedItem && isLowStock(focusedItem) ? "Low stock" : undefined}
          statusColor={colors.danger}
          details={focusedItem ? getItemDetails(focusedItem) : []}
          actions={focusedItem ? getItemActions(focusedItem) : []}
          disabled={busy || !inventory}
          onClose={() => setFocusedItemId(null)}
          onEdit={() => focusedItem && editor.open(focusedItem)}
          onRemove={() => focusedItem && removal.open(focusedItem)}
        />

        {editor.draft && (
          <InventoryItemDialog
            visible
            title={editor.itemId ? "Edit item" : "Add item"}
            draft={editor.draft}
            suggestionScope={
              !editor.itemId && inventory && linkedLists.length > 0 ? { resourceType: "inventory", resourceId: inventory.id } : undefined
            }
            confirmLabel={editor.itemId ? "Save" : "Add"}
            {...dialogState}
            error={editor.error}
            onChange={editor.changeDraft}
            onConfirm={editor.save}
            onClose={editor.close}
          />
        )}

        <MessageDialog
          visible={removal.target !== null}
          title="Remove item?"
          message={`Remove "${removal.target?.name ?? ""}" from this inventory?`}
          confirmLabel="Remove"
          destructive
          {...dialogState}
          error={removal.error}
          onConfirm={removal.confirm}
          onClose={removal.close}
        />

        <MessageDialog
          visible={bulkRemoval.target !== null}
          title="Remove selected items?"
          message={`Remove ${bulkRemoval.target?.length ?? 0} selected items from this inventory?`}
          confirmLabel="Remove"
          destructive
          {...dialogState}
          error={bulkRemoval.error}
          onConfirm={bulkRemoval.confirm}
          onClose={bulkRemoval.close}
        />

        <SelectionDialog
          visible={bulkMoveOpen}
          title="Move selected items"
          description={`Choose a destination for ${selectedItems.length} selected items.`}
          options={moveDestinations}
          {...dialogState}
          error={bulkMoveError}
          onSelect={(id) => void moveSelectedItems(id)}
          onClose={() => {
            if (!bulkMoving.current) setBulkMoveOpen(false);
          }}
          closeLabel="Cancel"
        />

        <InventoryFolderDialogs folders={folders} {...dialogState} />

        {inventory && (
          <ResourceConnectionDialogs
            resourceId={inventory.id}
            resourceType="inventory"
            connections={connections}
            {...dialogState}
            onMatch={confirmMatch}
          />
        )}

        <SelectionDialog
          visible={restock.selectingItem !== null}
          title="Add to list"
          description={`Choose a list for "${restock.selectingItem?.name ?? ""}".`}
          options={linkedLists.map((list) => ({ id: list.id, label: list.name }))}
          {...dialogState}
          onSelect={restock.selectList}
          onClose={restock.close}
        />

        {restock.draft && (
          <InventoryRestockDialog
            visible
            title="Add to list"
            item={restock.draft.item}
            listName={restock.draft.listName}
            quantity={restock.draft.quantity}
            confirmLabel="Add"
            {...dialogState}
            error={restock.error}
            onChangeQuantity={restock.changeQuantity}
            onConfirm={restock.confirm}
            onClose={restock.close}
          />
        )}

        {loading ? (
          <LoadingIndicator />
        ) : error ? (
          <LoadError error={error} retry={refresh} />
        ) : !userId ? (
          <Text style={sharedStyles.subtitle}>Sign in to view this inventory.</Text>
        ) : !inventory ? (
          <Text style={sharedStyles.subtitle}>Inventory not found.</Text>
        ) : searchOpen ? (
          <ResourceSearch
            header={resourceHeader}
            entries={inventory.items.map((item) => ({ item, context: inventory.folders.find((folder) => folder.id === item.folder_id)?.name }))}
            onSelect={setFocusedItemId}
          />
        ) : (
          <Animated.ScrollView
            ref={scrollRef}
            style={sharedStyles.flexOne}
            contentContainerStyle={sharedStyles.scrollContent}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {pins.message && <Text style={sharedStyles.errorText}>{pins.message}</Text>}

            {resourceHeader}

            <View style={[sharedStyles.resourceSection, selecting && { opacity: 0.45 }]} pointerEvents={selecting ? "none" : "auto"}>
              <InventorySummary
                accent={accent}
                totalItems={totalItems}
                folderCount={inventory.folders.length}
                lowStockCount={lowStockCount}
                onLowStockPress={() => setLowStockOpen(true)}
              />

              <LinkedResourceCards
                resources={linkedLists}
                onPress={(id) => router.replace({ pathname: "/lists/[listId]", params: { listId: id } })}
              />
            </View>
            {!activeFolder && folders.reorderError && (
              <Text style={[sharedStyles.errorText, { marginBottom: spacing.md }]}>{folders.reorderError}</Text>
            )}
            {inventory.folders.length > 0 && (
              <View style={sharedStyles.resourceSection}>
                <SectionHeading title="Folders" count={inventory.folders.length} />

                <SortableGroup
                  data={inventory.folders}
                  columns={2}
                  gap={spacing.sm}
                  scrollRef={scrollRef}
                  disabled={busy || !!activeFolder}
                  holdToReorder
                  onReorder={folders.reorderFolderCards}
                  renderItem={(folder) => (
                    <FolderCard
                      name={folder.name}
                      itemCount={inventory.items.filter((item) => item.folder_id === folder.id).length}
                      reorderable={inventory.folders.length > 1 && !busy && !selecting && !activeFolder}
                      navigationDisabled={navigationBusy || !!activeFolder}
                      onOpen={() => folders.openFolder(folder.id)}
                    />
                  )}
                />
              </View>
            )}
            {inventory.items.length === 0 && inventory.folders.length === 0 && (
              <EmptyState title="Nothing here yet" hint="Add your first item" onPress={() => editor.open()} />
            )}
            {rootItems.length > 0 && (
              <View style={sharedStyles.resourceSection}>
                {renderItemsHeading(rootItems, null)}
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
            selecting={selecting}
            onSelectItems={startSelection}
            onAdd={() => editor.open()}
            onRename={() => folders.openFolderDialog({ mode: "rename", folder: activeFolder })}
            onDelete={() => folders.openFolderDialog({ mode: "delete", folder: activeFolder })}
            onClose={folders.closeFolder}
          >
            {folders.reorderError && <Text style={sharedStyles.errorText}>{folders.reorderError}</Text>}

            {!folders.movingItem && folders.moveError && <Text style={sharedStyles.errorText}>{folders.moveError}</Text>}

            {visibleItems.length > 0 && renderItemsHeading(visibleItems, activeFolder.id)}

            {visibleItems.length > 0 ? (
              renderItems(visibleItems, folderScrollRef, activeFolder.id)
            ) : (
              <EmptyState title="Empty folder" hint="Add items to this folder" />
            )}
          </InventoryFolderPanel>
        )}
      </SafeAreaView>
    </ReorderProvider>
  );
}
