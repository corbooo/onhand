import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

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

type InventoryResult = {
  scope: string;
  inventory: InventoryDetail | null;
  error: string | null;
};

export function useInventory(inventoryId: string | undefined) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const scope = !authLoading && userId && inventoryId ? `${userId}:${inventoryId}` : null;

  const [result, setResult] = useState<InventoryResult | null>(null);
  const [busy, setBusy] = useState(false);

  const requestVersion = useRef(0);
  const writing = useRef(false);

  const current = result?.scope === scope ? result : null;

  const inventory = current?.inventory ?? null;
  const error = current?.error ?? null;
  const loading = authLoading || (!!scope && current === null);

  useEffect(() => {
    setResult(null);
    setBusy(false);

    return () => {
      requestVersion.current++;
      writing.current = false;
    };
  }, [scope]);

  useFocusEffect(
    useCallback(() => {
      if (!scope || !inventoryId || writing.current) return;

      let active = true;
      const version = ++requestVersion.current;

      getInventoryDetail(inventoryId)
        .then((inventory) => {
          if (active && requestVersion.current === version) {
            setResult({ scope, inventory, error: null });
          }
        })
        .catch((error) => {
          if (active && requestVersion.current === version) {
            setResult({
              scope,
              inventory: null,
              error: error instanceof Error ? error.message : "Could not load inventory",
            });
          }
        });

      return () => {
        active = false;
      };
    }, [scope, inventoryId]),
  );

  async function mutate(
    change: (current: InventoryDetail) => Promise<InventoryDetail>,
    optimistic?: InventoryDetail,
  ) {
    if (!inventory || !scope || writing.current) {
      throw new Error("Inventory is not ready");
    }

    writing.current = true;
    const version = ++requestVersion.current;

    setBusy(true);

    try {
      if (optimistic) {
        setResult({
          scope,
          inventory: optimistic,
          error: null,
        });
      }

      const updated = await change(inventory);

      if (requestVersion.current === version) {
        setResult({
          scope,
          inventory: updated,
          error: null,
        });
      }
    } catch (error) {
      if (optimistic && requestVersion.current === version) {
        setResult({
          scope,
          inventory,
          error: null,
        });
      }

      throw error;
    } finally {
      if (requestVersion.current === version) {
        writing.current = false;
        setBusy(false);
      }
    }
  }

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
