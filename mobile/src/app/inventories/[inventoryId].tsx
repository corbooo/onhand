import { useState } from "react";
import { Text, View, type ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";

import { InventoryIcon } from "@/icons";

import MessageDialog from "@/components/dialogs/MessageDialog";
import SelectionDialog from "@/components/dialogs/SelectionDialog";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";
import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import FolderCard from "@/components/ui/FolderCard";
import LinkedResourceCard from "@/components/ui/LinkedResourceCard";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SectionHeading from "@/components/ui/SectionHeading";
import SortableGroup from "@/components/ui/SortableGroup";

import InventoryFolderDialogs from "@/features/inventories/components/InventoryFolderDialogs";
import InventoryFolderPanel from "@/features/inventories/components/InventoryFolderPanel";
import InventoryItemDialog from "@/features/inventories/components/InventoryItemDialog";
import InventoryItemRow from "@/features/inventories/components/InventoryItemRow";
import InventoryMatchDialog from "@/features/inventories/components/InventoryMatchDialog";
import InventoryRestockDialog from "@/features/inventories/components/InventoryRestockDialog";
import InventorySummary from "@/features/inventories/components/InventorySummary";
import { useInventory } from "@/features/inventories/hooks/useInventory";
import { useInventoryFolders } from "@/features/inventories/hooks/useInventoryFolders";
import { useInventoryLink } from "@/features/inventories/hooks/useInventoryLink";
import { useInventoryRestock } from "@/features/inventories/hooks/useInventoryRestock";
import type { InventoryItem } from "@/features/inventories/types";
import { EMPTY_DRAFT, isLowStock, parseInventoryDraft, toInventoryDraft } from "@/features/inventories/utils";
import { useItemEditor } from "@/features/items/hooks/useItemEditor";
import ResourcePinMenu from "@/features/spaces/components/ResourcePinMenu";
import { usePinnedResources } from "@/context/PinnedResourcesContext";

import { useScreenActions } from "@/context/MenuContext";
import { useConfirmation } from "@/hooks/useConfirmation";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function InventoryScreen() {
  const { inventoryId } = useLocalSearchParams<{ inventoryId: string }>();
  const router = useRouter();
  const scrollRef = useAnimatedRef<ScrollView>();
  const folderScrollRef = useAnimatedRef<ScrollView>();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();
  const inventoryState = useInventory(inventoryId);
  const {
    inventory,
    loading,
    refreshing,
    error,
    refreshError,
    userId,
    busy,
    mutating,
    updateItem,
    createItem: persistItem,
    removeItem: deleteItem,
    updateLinkedList: persistLink,
    confirmMatch,
    restockItem,
  } = inventoryState;

  const navigationBusy = mutating;

  const folders = useInventoryFolders(inventoryState);
  const { activeFolder, visibleItems, rootItems } = folders;
  const pins = usePinnedResources();

  const editor = useItemEditor({
    disabled: busy || !inventory,
    emptyDraft: EMPTY_DRAFT,
    toDraft: toInventoryDraft,
    parseDraft: parseInventoryDraft,
    create: (input, catalogId) => persistItem({ ...input, folder_id: folders.currentFolderId }, catalogId),
    update: updateItem,
  });

  const removal = useConfirmation<InventoryItem>(busy || !inventory, (item) => deleteItem(item.id), "Could not remove item");

  const link = useInventoryLink(inventory, busy, persistLink);
  const { linkedListId } = link;

  const [matchDialogKey, setMatchDialogKey] = useState<string | null>(null);
  const matchKey = inventory && linkedListId ? `${inventory.id}:${linkedListId}` : null;

  const restock = useInventoryRestock(busy, linkedListId, link.linkedListName, restockItem);

  const totalItems = inventory?.items.length ?? 0;
  const lowStockCount = inventory?.items.filter(isLowStock).length ?? 0;
  const stockSummary = (
    <>
      {totalItems} {totalItems === 1 ? "item" : "items"}
      {lowStockCount > 0 && <Text style={{ color: colors.danger }}>{` · ${lowStockCount} low stock`}</Text>}
    </>
  );

  useScreenActions(
    inventory && userId && !loading && !error && !activeFolder
      ? [
          { id: "add-item", label: "Add Item", enabled: !busy, onPress: () => editor.open() },
          { id: "create-folder", label: "New Folder", enabled: !busy, onPress: () => folders.openFolderDialog({ mode: "create" }) },
          ...(matchKey ? [{ id: "match-items", label: "Match Items", enabled: !busy, onPress: () => setMatchDialogKey(matchKey) }] : []),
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
          onReorder={(items) => folders.reorderVisibleItems(items, folderId)}
          renderItem={(item, index) => (
            <InventoryItemRow
              name={item.name}
              quantity={item.quantity}
              unit={item.unit}
              notes={item.notes}
              lowStock={isLowStock(item)}
              divider={index > 0}
              disabled={disabled}
              onEdit={() => editor.open(item)}
              onMove={inventory?.folders.length ? () => folders.openMoveDialog(item) : undefined}
              onRemoveFromFolder={item.folder_id !== null ? () => void folders.moveToRoot(item) : undefined}
              onRemove={() => removal.open(item)}
              onRestock={linkedListId ? () => restock.open(item) : undefined}
            />
          )}
        />
      </View>
    );
  }

  const dialogState = { busy: mutating, disabled: busy || !inventory };

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <CollapsibleTopBar
        leading={<SpaceBackButton spaceId={inventory?.space_id} />}
        trailing={
          inventory && <ResourcePinMenu resource={{ id: inventory.id, name: inventory.name, space_id: inventory.space_id, type: "inventory" }} />
        }
        icon={<InventoryIcon width={26} height={26} color={colors.inventory} />}
        label={inventory?.space_name}
        title={inventory?.name}
        summary={stockSummary}
        connection={
          userId
            ? {
                refreshing: refreshing || pins.refreshing,
                refreshError: refreshError ?? pins.refreshError,
                ready: !!inventory && !loading && !error && !pins.loading && !pins.error,
              }
            : undefined
        }
        animatedStyle={compactHeaderStyle}
      />

      {editor.draft && (
        <InventoryItemDialog
          visible
          title={editor.itemId ? "Edit item" : "Add item"}
          draft={editor.draft}
          suggestionScope={!editor.itemId && inventory && linkedListId ? { resourceType: "inventory", resourceId: inventory.id } : undefined}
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

      <InventoryFolderDialogs folders={folders} {...dialogState} />

      {inventory && linkedListId && matchKey && matchDialogKey === matchKey && (
        <InventoryMatchDialog
          inventoryId={inventory.id}
          linkedListId={linkedListId}
          busy={busy}
          onConfirm={confirmMatch}
          onClose={() => setMatchDialogKey(null)}
        />
      )}

      <SelectionDialog
        visible={link.dialog === "link"}
        title="Link List"
        options={link.options}
        selectedId={linkedListId}
        loading={link.loading}
        {...dialogState}
        error={link.selectionError}
        emptyMessage={link.listsUnavailable ? "Lists are unavailable" : "No lists in this Space yet"}
        onSelect={link.update}
        onClose={link.close}
      />

      <MessageDialog
        visible={link.dialog === "unlink"}
        title={linkedListId ? "Unlink List?" : "No list linked"}
        message={
          linkedListId ? "Remove the connection? Both resources and their items will be preserved." : "This inventory is not linked to a list."
        }
        confirmLabel={linkedListId ? "Unlink" : "OK"}
        destructive={!!linkedListId}
        {...dialogState}
        error={link.error}
        onConfirm={linkedListId ? () => link.update(null) : undefined}
        onClose={link.close}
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
        <Text style={sharedStyles.subtitle}>{error}</Text>
      ) : !userId ? (
        <Text style={sharedStyles.subtitle}>Sign in to view this inventory.</Text>
      ) : !inventory ? (
        <Text style={sharedStyles.subtitle}>Inventory not found.</Text>
      ) : (
        <Animated.ScrollView
          ref={scrollRef}
          style={sharedStyles.flexOne}
          contentContainerStyle={sharedStyles.scrollContent}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          {pins.message && <Text style={sharedStyles.errorText}>{pins.message}</Text>}

          <ResourceHeader
            icon={<InventoryIcon width={22} height={22} color={colors.inventory} />}
            spaceName={inventory.space_name}
            title={inventory.name}
            onLayout={handleHeaderLayout}
          />

          <View style={sharedStyles.resourceSection}>
            <InventorySummary totalItems={totalItems} folderCount={inventory.folders.length} lowStockCount={lowStockCount} />

            {linkedListId && (
              <LinkedResourceCard
                label="Linked list"
                name={link.linkedListName}
                action={link.linkedList && <ResourcePinMenu resource={link.linkedList} />}
                onPress={() => router.replace({ pathname: "/lists/[listId]", params: { listId: linkedListId } })}
              />
            )}
          </View>

          {!activeFolder && folders.reorderError && (
            <Text style={[sharedStyles.errorText, { marginBottom: spacing.md }]}>{folders.reorderError}</Text>
          )}

          {inventory.folders.length > 0 && (
            <View style={sharedStyles.resourceSection}>
              <SectionHeading title="Folders" count={inventory.folders.length} reorderable={inventory.folders.length > 1 && !busy && !activeFolder} />

              <SortableGroup
                data={inventory.folders}
                columns={2}
                gap={spacing.sm}
                scrollRef={scrollRef}
                disabled={busy || !!activeFolder}
                onReorder={folders.reorderFolderCards}
                renderItem={(folder) => (
                  <FolderCard
                    name={folder.name}
                    itemCount={inventory.items.filter((item) => item.folder_id === folder.id).length}
                    disabled={busy || !!activeFolder}
                    navigationDisabled={navigationBusy || !!activeFolder}
                    onOpen={() => folders.openFolder(folder.id)}
                    onRename={() => folders.openFolderDialog({ mode: "rename", folder })}
                    onDelete={() => folders.openFolderDialog({ mode: "delete", folder })}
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
              <SectionHeading title="All Items" count={rootItems.length} reorderable={rootItems.length > 1 && !busy && !activeFolder} />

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
          onAdd={() => editor.open()}
          onClose={folders.closeFolder}
        >
          {folders.reorderError && <Text style={sharedStyles.errorText}>{folders.reorderError}</Text>}

          {!folders.movingItem && folders.moveError && <Text style={sharedStyles.errorText}>{folders.moveError}</Text>}

          {visibleItems.length > 1 && !busy && <SectionHeading title="Items" reorderable />}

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
