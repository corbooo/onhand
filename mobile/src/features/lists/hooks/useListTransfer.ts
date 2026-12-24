import { useState } from "react";

import type { ListItem } from "@/features/lists/types";
import { getErrorMessage } from "@/lib/errors";

export function useListTransfer(busy: boolean, transferItems: (itemIds: string[], inventoryId: string) => Promise<void>) {
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function open(items: ListItem[]) {
    if (busy || items.length === 0) return;

    setError(null);
    setItems(items);
  }

  function close() {
    setItems(null);
  }

  async function confirm(inventoryId: string) {
    if (!items || busy) return;

    setError(null);

    try {
      await transferItems(
        items.map((item) => item.id),
        inventoryId,
      );

      close();
    } catch (error) {
      setError(getErrorMessage(error, "Could not transfer items"));
    }
  }

  return { items, error, open, close, confirm };
}
