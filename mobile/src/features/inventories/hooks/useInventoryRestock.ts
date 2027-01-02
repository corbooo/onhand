import { useState } from "react";

import type { InventoryItem } from "@/features/inventories/types";
import { parseQuantity } from "@/features/items/utils";
import { getErrorMessage } from "@/lib/errors";
import type { ResourceSummary } from "@/types/resources";

type RestockDraft = { item: InventoryItem; listId: string; listName: string; quantity: string };

export function useInventoryRestock(
  busy: boolean,
  linkedLists: ResourceSummary[],
  restockItem: (itemId: string, listId: string, quantity: number | null) => Promise<void>,
  notify: (message: string) => void,
) {
  const [selectingItem, setSelectingItem] = useState<InventoryItem | null>(null);
  const [draft, setDraft] = useState<RestockDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  function open(item: InventoryItem) {
    if (busy || linkedLists.length === 0) return;

    setError(null);
    if (linkedLists.length === 1) {
      prepare(item, linkedLists[0]);
    } else {
      setSelectingItem(item);
    }
  }

  function prepare(item: InventoryItem, list: ResourceSummary) {
    setSelectingItem(null);
    setDraft({ item, listId: list.id, listName: list.name, quantity: "" });
  }

  function selectList(listId: string) {
    const list = linkedLists.find((list) => list.id === listId);
    if (!busy && selectingItem && list) prepare(selectingItem, list);
  }

  function changeQuantity(quantity: string) {
    setDraft((current) => (current ? { ...current, quantity } : null));
  }

  function close() {
    setSelectingItem(null);
    setDraft(null);
  }

  async function confirm() {
    if (!draft || busy) return;

    setError(null);

    try {
      await restockItem(draft.item.id, draft.listId, parseQuantity(draft.quantity));

      close();

      notify(`${draft.item.name} added to ${draft.listName}`);
    } catch (error) {
      setError(getErrorMessage(error, "Could not add item to list"));
    }
  }

  return { selectingItem, draft, error, open, selectList, changeQuantity, close, confirm };
}
