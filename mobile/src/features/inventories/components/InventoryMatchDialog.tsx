import { useCallback, useState } from "react";

import SelectionDialog from "@/components/dialogs/SelectionDialog";

import { getInventoryItemMatches } from "@/features/inventories/api";
import type { ItemMatch } from "@/features/items/types";

import { useLiveCollection } from "@/hooks/useLiveCollection";
import { cacheKeys } from "@/lib/cache";
import { getErrorMessage } from "@/lib/errors";

type InventoryMatchDialogProps = {
  inventoryId: string;
  listId: string;
  targetName: string;
  busy: boolean;
  onConfirm: (match: ItemMatch) => Promise<void>;
  onClose: () => void;
};

export default function InventoryMatchDialog({ inventoryId, listId, targetName, busy, onConfirm, onClose }: InventoryMatchDialogProps) {
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => getInventoryItemMatches(inventoryId, listId), [inventoryId, listId]);

  const matches = useLiveCollection(cacheKeys.resource("inventory", inventoryId), load, cacheKeys.resource("list", listId));

  async function connect(itemId: string) {
    const match = matches.data.find((item) => item.inventory_item_id === itemId);

    if (!match || busy || matches.busy || matches.error) return;

    setError(null);

    try {
      await matches.mutate(() => onConfirm(match));
    } catch (error) {
      setError(getErrorMessage(error, "Could not connect items"));
    }
  }

  return (
    <SelectionDialog
      visible
      title="Match Items"
      description={`Match items with "${targetName}". Connected items share a name. Quantities and notes remain separate.`}
      options={matches.data.map((match) => ({
        id: match.inventory_item_id,
        label: match.list_name === match.inventory_name ? `Connect ${match.list_name}` : `Connect ${match.inventory_name} → ${match.list_name}`,
      }))}
      loading={matches.loading}
      busy={matches.mutating}
      disabled={busy || !!matches.error}
      error={error ?? matches.error}
      emptyMessage={matches.error ? "Matches unavailable" : "No matching items found"}
      onSelect={connect}
      onClose={onClose}
    />
  );
}
