import { useResourceDetail } from "@/hooks/useResourceDetail";
import { reorderSubset } from "@/lib/reorder";

import {
  createInventoryItem,
  importInventoryItems,
  deleteInventoryItem,
  getInventoryDetail,
  reorderInventoryItems,
  setResourceLink,
  updateInventoryItem,
  createInventoryFolder,
  renameInventoryFolder,
  deleteInventoryFolder,
  reorderInventoryFolders,
  confirmInventoryItemMatch,
  restockInventoryItem,
  moveInventoryItems,
  deleteInventoryItems,
} from "@/features/inventories/api";

import type { InventoryDetail, InventoryItem, InventoryItemInput, InventoryItemChanges } from "@/features/inventories/types";

import type { ItemMatch } from "@/features/items/types";

export function useInventory(inventoryId: string | undefined) {
  const {
    data: inventory,
    state,
    mutate,
    mutateItem,
    insertItem,
    removeResourceItem,
    reorderResourceItems,
  } = useResourceDetail<InventoryItem, InventoryDetail>(inventoryId, getInventoryDetail, "inventory");

  function importItems(items: InventoryItemInput[]) {
    return mutate(async (current) => {
      const imported = await importInventoryItems(current.id, items);
      return { ...current, items: [...current.items, ...imported] };
    });
  }

  function updateItem(itemId: string, changes: InventoryItemChanges) {
    return mutateItem(
      itemId,
      (item) => ({ ...item, ...changes }),
      (current) => updateInventoryItem(current.id, itemId, changes),
    );
  }

  function createItem(input: InventoryItemInput, catalogId?: string) {
    return insertItem({ id: "pending", ...input, folder_id: input.folder_id ?? null }, (current) =>
      createInventoryItem(current.id, input, catalogId),
    );
  }

  function removeItem(itemId: string) {
    return removeResourceItem(itemId, (current) => deleteInventoryItem(current.id, itemId));
  }

  function moveItems(itemIds: string[], folderId: string | null) {
    return mutate(async (current) => {
      await moveInventoryItems(current.id, itemIds, folderId);

      const ids = new Set(itemIds);

      return { ...current, items: current.items.map((item) => (ids.has(item.id) ? { ...item, folder_id: folderId } : item)) };
    });
  }

  function removeItems(itemIds: string[]) {
    return mutate(async (current) => {
      await deleteInventoryItems(current.id, itemIds);

      const ids = new Set(itemIds);

      return { ...current, items: current.items.filter((item) => !ids.has(item.id)) };
    });
  }

  function reorderItems(items: InventoryItem[], folderId?: string | null) {
    return reorderResourceItems(
      items.map((item) => item.id),
      reorderInventoryItems,
      (item) => folderId === undefined || item.folder_id === folderId,
    );
  }

  function saveFolder(name: string, folderId?: string) {
    return mutate(async (current) => {
      const folder = folderId ? await renameInventoryFolder(current.id, folderId, name) : await createInventoryFolder(current.id, name);

      return { ...current, folders: folderId ? current.folders.map((item) => (item.id === folderId ? folder : item)) : [...current.folders, folder] };
    });
  }

  function removeFolder(folderId: string) {
    return mutate(async (current) => {
      await deleteInventoryFolder(current.id, folderId);

      return {
        ...current,
        folders: current.folders.filter((folder) => folder.id !== folderId),
        items: current.items.map((item) => (item.folder_id === folderId ? { ...item, folder_id: null } : item)),
      };
    });
  }

  function reorderFolders(folderIds: string[]) {
    function reorder(current: InventoryDetail): InventoryDetail {
      return { ...current, folders: reorderSubset(current.folders, folderIds) };
    }

    return mutate(async (current) => {
      const updated = reorder(current);

      await reorderInventoryFolders(current.id, folderIds);

      return updated;
    }, reorder);
  }

  function updateLink(listId: string, linked: boolean) {
    return mutate(async (current) => {
      await setResourceLink(current.id, listId, linked);

      return getInventoryDetail(current.id);
    });
  }

  function confirmMatch(listId: string, match: ItemMatch) {
    return mutate(async (current) => {
      await confirmInventoryItemMatch(current.id, listId, match);

      return getInventoryDetail(current.id);
    });
  }

  function restockItem(itemId: string, listId: string, quantity: number | null) {
    return mutate(async (current) => {
      if (!current.linked_lists.some((list) => list.id === listId)) {
        throw new Error("Linked list has changed. Please try again.");
      }

      await restockInventoryItem(current.id, itemId, listId, quantity);

      return current;
    });
  }

  return {
    inventory,
    ...state,
    updateItem,
    createItem,
    importItems,
    removeItem,
    moveItems,
    removeItems,
    reorderItems,
    updateLink,
    saveFolder,
    removeFolder,
    reorderFolders,
    confirmMatch,
    restockItem,
  };
}
