import { useResourceDetail } from "@/hooks/useResourceDetail";
import { reorderSubset } from "@/lib/reorder";

import {
  createInventoryItem,
  deleteInventoryItem,
  getInventoryDetail,
  reorderInventoryItems,
  setInventoryLinkedList,
  updateInventoryItem,
  createInventoryFolder,
  renameInventoryFolder,
  deleteInventoryFolder,
  reorderInventoryFolders,
} from "@/features/inventories/api";

import type {
  InventoryDetail,
  InventoryItem,
  InventoryItemInput,
  InventoryItemChanges,
} from "@/features/inventories/types";

export function useInventory(inventoryId: string | undefined) {
  const {
    data: inventory,
    loading,
    refreshing,
    error,
    refreshError,
    userId,
    busy,
    mutate,
    mutateItem,
    insertItem,
    removeResourceItem,
  } = useResourceDetail<InventoryItem, InventoryDetail>(
    inventoryId,
    getInventoryDetail,
    "inventory",
  );

  function updateItem(itemId: string, changes: InventoryItemChanges) {
    return mutateItem(
      itemId,
      (item) => ({ ...item, ...changes }),
      (current) => updateInventoryItem(current.id, itemId, changes),
    );
  }

  function saveItem(input: InventoryItemInput, itemId?: string) {
    if (itemId) {
      return updateItem(itemId, input);
    }

    return insertItem(
      {
        id: "pending",
        ...input,
        folder_id: input.folder_id ?? null,
      },
      (current) => createInventoryItem(current.id, input),
    );
  }

  function removeItem(itemId: string) {
    return removeResourceItem(itemId, (current) => deleteInventoryItem(current.id, itemId));
  }

  async function reorderItems(items: InventoryItem[], folderId?: string | null) {
    if (!inventory) {
      throw new Error("Inventory is not ready");
    }

    const orderedItems = reorderSubset(
      inventory.items,
      items.map((item) => item.id),
      (item) => folderId === undefined || item.folder_id === folderId,
    );

    return mutate(
      async (current) => {
        await reorderInventoryItems(
          current.id,
          orderedItems.map((item) => item.id),
        );

        return { ...current, items: orderedItems };
      },
      (current) => ({ ...current, items: orderedItems }),
    );
  }

  function saveFolder(name: string, folderId?: string) {
    return mutate(async (current) => {
      const folder = folderId
        ? await renameInventoryFolder(current.id, folderId, name)
        : await createInventoryFolder(current.id, name);

      return {
        ...current,
        folders: folderId
          ? current.folders.map((item) => item.id === folderId ? folder : item)
          : [...current.folders, folder],
      };
    });
  }

  function removeFolder(folderId: string) {
    return mutate(async (current) => {
      await deleteInventoryFolder(current.id, folderId);

      return {
        ...current,
        folders: current.folders.filter((folder) => folder.id !== folderId),
        items: current.items.map((item) =>
          item.folder_id === folderId
            ? { ...item, folder_id: null }
            : item,
        ),
      };
    });
  }

  function reorderFolders(folderIds: string[]) {
    if (!inventory) {
      throw new Error("Inventory is not ready");
    }

    const folders = reorderSubset(inventory.folders, folderIds);

    return mutate(
      async (current) => {
        await reorderInventoryFolders(current.id, folderIds);

        return { ...current, folders };
      },
      (current) => ({ ...current, folders }),
    );
  }

  function updateLinkedList(listId: string | null) {
    return mutate(async (current) => {
      const result = await setInventoryLinkedList(current.id, listId);

      return {
        ...current,
        linked_list_id: result.linked_list_id,
      };
    });
  }

  return {
    inventory,
    loading,
    refreshing,
    error,
    refreshError,
    userId,
    busy,
    updateItem,
    saveItem,
    removeItem,
    reorderItems,
    updateLinkedList,
    saveFolder,
    removeFolder,
    reorderFolders,
  };
}
