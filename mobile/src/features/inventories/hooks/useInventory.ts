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
  } = useResourceDetail(inventoryId, getInventoryDetail);
  
  function saveItem(input: InventoryItemInput, itemId?: string) {
    return mutate(async (current) => {
      const savedItem = itemId
        ? await updateInventoryItem(current.id, itemId, input)
        : await createInventoryItem(current.id, input);

      return {
        ...current,
        items: itemId
          ? current.items.map((item) => (item.id === savedItem.id ? savedItem : item))
          : [...current.items, savedItem],
      };
    });
  }

  function removeItem(itemId: string) {
    return mutate(async (current) => {
      await deleteInventoryItem(current.id, itemId);

      return {
        ...current,
        items: current.items.filter((item) => item.id !== itemId),
      };
    });
  }

  async function reorderItems(items: InventoryItem[]) {
    if (!inventory) {
      throw new Error("Inventory is not ready");
    }

    const reordered = { ...inventory, items };

    return mutate(async (current) => {
      await reorderInventoryItems(
        current.id,
        items.map((item) => item.id),
      );

      return reordered;
    }, reordered);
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
