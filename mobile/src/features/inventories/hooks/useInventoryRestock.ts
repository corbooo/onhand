import { useState } from "react";

import type { InventoryItem } from "@/features/inventories/types";
import { parseQuantity } from "@/features/items/utils";
import { getErrorMessage } from "@/lib/errors";

type RestockDraft = { item: InventoryItem; listId: string; listName: string; quantity: string };

export function useInventoryRestock(
  busy: boolean,
  linkedListId: string | null | undefined,
  linkedListName: string,
  restockItem: (itemId: string, listId: string, quantity: number | null) => Promise<void>,
) {
  const [draft, setDraft] = useState<RestockDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  function open(item: InventoryItem) {
    if (busy || !linkedListId) return;

    setError(null);
    setDraft({ item, listId: linkedListId, listName: linkedListName, quantity: "" });
  }

  function changeQuantity(quantity: string) {
    setDraft((current) => (current ? { ...current, quantity } : null));
  }

  function close() {
    setDraft(null);
  }

  async function confirm() {
    if (!draft || busy) return;

    setError(null);

    try {
      await restockItem(draft.item.id, draft.listId, parseQuantity(draft.quantity));

      close();
    } catch (error) {
      setError(getErrorMessage(error, "Could not add item to list"));
    }
  }

  return { draft, error, open, changeQuantity, close, confirm };
}
