import { useRef, useState } from "react";

import { getInventoryItemMatches } from "@/features/inventories/api";
import type { ItemMatch } from "@/features/items/types";
import type { ListItem } from "@/features/lists/types";
import { getErrorMessage } from "@/lib/errors";

type TransferPlan = { inventoryId: string; matches: ItemMatch[] };

export function useListTransfer(
  listId: string | undefined,
  busy: boolean,
  transferItems: (itemIds: string[], inventoryId: string, matches?: ItemMatch[]) => Promise<void>,
) {
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [plan, setPlan] = useState<TransferPlan | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inFlight = useRef(false);

  function open(items: ListItem[]) {
    if (busy || inFlight.current || items.length === 0) return;

    setError(null);
    setPlan(null);
    setItems(items);
    setSelectedIds(items.map((item) => item.id));
  }

  function backToSelection() {
    if (inFlight.current) return;

    setPlan(null);
    setError(null);
  }

  function close() {
    if (inFlight.current) return;

    setItems(null);
    setSelectedIds([]);
    setPlan(null);
    setError(null);
  }

  function toggleItem(itemId: string) {
    if (busy || inFlight.current || plan) return;

    setError(null);

    setSelectedIds((current) => (current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]));
  }

  function toggleAll() {
    if (!items || busy || inFlight.current || plan) return;

    setError(null);

    setSelectedIds((current) => (current.length === items.length ? [] : items.map((item) => item.id)));
  }

  async function confirm(inventoryId: string) {
    if (!listId || !items || !selectedIds.length || busy || inFlight.current) return;
    if (plan && plan.inventoryId !== inventoryId) return;

    inFlight.current = true;
    setPending(true);
    setError(null);

    try {
      const itemIds = items.filter((item) => selectedIds.includes(item.id)).map((item) => item.id);

      if (!plan) {
        const matches = (await getInventoryItemMatches(inventoryId, listId)).filter((match) => itemIds.includes(match.list_item_id));

        if (matches.length > 0) {
          setPlan({ inventoryId, matches });
          return;
        }
      }

      await transferItems(itemIds, inventoryId, plan?.matches ?? []);

      setItems(null);
      setSelectedIds([]);
      setPlan(null);
    } catch (error) {
      setPlan(null);
      setError(getErrorMessage(error, "Could not transfer items"));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return { items, selectedIds, plan, pending, error, open, close, backToSelection, toggleItem, toggleAll, confirm };
}
