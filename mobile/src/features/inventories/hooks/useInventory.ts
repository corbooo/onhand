import { useResourceDetail } from "@/hooks/useResourceDetail";

import {
  createInventoryItem,
  deleteInventoryItem,
  getInventoryDetail,
  reorderInventoryItems,
  setInventoryLinkedList,
  updateInventoryItem,
} from "@/features/inventories/api";

import type {
  InventoryDetail,
  InventoryItem,
  InventoryItemInput,
} from "@/features/inventories/types";

export function useInventory(inventoryId: string | undefined) {
  const {
    data: inventory,
    loading,
    error,
    userId,
    busy,
    mutate,
    mutateItem,
    insertItem,
    removeResourceItem,
  } = useResourceDetail<InventoryItem, InventoryDetail>(inventoryId, getInventoryDetail);

  function saveItem(input: InventoryItemInput, itemId?: string) {
    if (itemId) {
      return mutateItem(
        itemId,
        (item) => ({ ...item, ...input }),
        (current) => updateInventoryItem(current.id, itemId, input),
      );
    }

    return insertItem(
      {
        id: "pending",
        ...input,
      },
      (current) => createInventoryItem(current.id, input),
    );
  }

  function removeItem(itemId: string) {
    return removeResourceItem(itemId, (current) => deleteInventoryItem(current.id, itemId));
  }

  async function reorderItems(items: InventoryItem[]) {
    if (!inventory) {
      throw new Error("Inventory is not ready");
    }

    const reordered = { ...inventory, items };

    return mutate(
      async (current) => {
        await reorderInventoryItems(
          current.id,
          items.map((item) => item.id),
        );

        return reordered;
      },
      () => reordered,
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
    error,
    userId,
    busy,
    saveItem,
    removeItem,
    reorderItems,
    updateLinkedList,
  };
}
