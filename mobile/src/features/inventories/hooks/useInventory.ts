import { useEffect, useState } from "react";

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

export function useInventory(inventoryId: string | undefined) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [inventory, setInventory] = useState<InventoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [reordering, setReordering] = useState(false);

  useEffect(() => {
    let active = true;

    setInventory(null);
    setError(null);

    if (authLoading || !userId || !inventoryId) {
      setLoading(authLoading);

      return;
    }

    setLoading(true);

    getInventoryDetail(inventoryId)
      .then((data) => {
        if (active) setInventory(data);
      })
      .catch((error) => {
        if (active) {
          setError(error instanceof Error ? error.message : "Could not load inventory");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [inventoryId, userId, authLoading]);

  async function saveItem(input: InventoryItemInput, itemId?: string) {
    if (!inventory || saving || removing) return;

    setSaving(true);

    try {
      const savedItem = itemId
        ? await updateInventoryItem(inventory.id, itemId, input)
        : await createInventoryItem(inventory.id, input);

      setInventory((current) =>
        current?.id === inventory.id
          ? {
              ...current,
              items: itemId
                ? current.items.map((item) => (item.id === savedItem.id ? savedItem : item))
                : [...current.items, savedItem],
            }
          : current,
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeItem(itemId: string) {
    if (!inventory || removing || saving) return;

    setRemoving(true);

    try {
      await deleteInventoryItem(inventory.id, itemId);

      setInventory((current) =>
        current?.id === inventory.id
          ? {
              ...current,
              items: current.items.filter((item) => item.id !== itemId),
            }
          : current,
      );
    } finally {
      setRemoving(false);
    }
  }

  async function reorderItems(items: InventoryItem[]) {
    if (!inventory || reordering || saving || removing) return;

    const currentInventoryId = inventory.id;
    const previousItems = inventory.items;

    setReordering(true);

    setInventory((current) =>
      current?.id === currentInventoryId ? { ...current, items } : current,
    );

    try {
      await reorderInventoryItems(
        currentInventoryId,
        items.map((item) => item.id),
      );
    } catch (error) {
      setInventory((current) =>
        current?.id === currentInventoryId ? { ...current, items: previousItems } : current,
      );

      throw error;
    } finally {
      setReordering(false);
    }
  }

  async function updateLinkedList(inventoryId: string, listId: string | null) {
    const result = await setInventoryLinkedList(inventoryId, listId);

    setInventory((current) =>
      current?.id === inventoryId ? { ...current, linked_list_id: result.linked_list_id } : current,
    );
  }

  return {
    inventory,
    loading,
    error,
    userId,
    saving,
    removing,
    reordering,
    saveItem,
    removeItem,
    reorderItems,
    updateLinkedList,
  };
}
