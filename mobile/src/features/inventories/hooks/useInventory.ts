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
  confirmInventoryItemMatch,
  restockInventoryItem,
} from "@/features/inventories/api";

import type {
  InventoryDetail,
  InventoryItem,
  InventoryItemInput,
  InventoryItemChanges,
} from "@/features/inventories/types";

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

  function updateItem(itemId: string, changes: InventoryItemChanges) {
    return mutateItem(
      itemId,
      (item) => ({ ...item, ...changes }),
      (current) => updateInventoryItem(current.id, itemId, changes),
    );
  }

  function createItem(input: InventoryItemInput, catalogId?: string) {
    return insertItem(
      {
        id: "pending",
        ...input,
        folder_id: input.folder_id ?? null,
      },
      (current) => createInventoryItem(current.id, input, catalogId),
    );
  }

  function removeItem(itemId: string) {
    return removeResourceItem(itemId, (current) => deleteInventoryItem(current.id, itemId));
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
      const folder = folderId
        ? await renameInventoryFolder(current.id, folderId, name)
        : await createInventoryFolder(current.id, name);

      return {
        ...current,
        folders: folderId
          ? current.folders.map((item) => (item.id === folderId ? folder : item))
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
        items: current.items.map((item) => (item.folder_id === folderId ? { ...item, folder_id: null } : item)),
      };
    });
  }

  function reorderFolders(folderIds: string[]) {
    function reorder(current: InventoryDetail): InventoryDetail {
      return {
        ...current,
        folders: reorderSubset(current.folders, folderIds),
      };
    }

    return mutate(async (current) => {
      const updated = reorder(current);

      await reorderInventoryFolders(current.id, folderIds);

      return updated;
    }, reorder);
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

  function confirmMatch(match: ItemMatch) {
    return mutate(async (current) => {
      await confirmInventoryItemMatch(current.id, match);

      return getInventoryDetail(current.id);
    });
  }

  function restockItem(itemId: string, listId: string, quantity: number | null) {
    return mutate(async (current) => {
      if (current.linked_list_id !== listId) {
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
    removeItem,
    reorderItems,
    updateLinkedList,
    saveFolder,
    removeFolder,
    reorderFolders,
    confirmMatch,
    restockItem,
  };
}
