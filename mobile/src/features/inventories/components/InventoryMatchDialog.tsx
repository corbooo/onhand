import { useCallback, useEffect, useState } from "react";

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
  automatic?: boolean;
  onConfirm: (match: ItemMatch) => Promise<void>;
  onClose: () => void;
};

export default function InventoryMatchDialog({
  inventoryId,
  listId,
  targetName,
  busy,
  automatic = false,
  onConfirm,
  onClose,
}: InventoryMatchDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(!automatic);

  const load = useCallback(() => getInventoryItemMatches(inventoryId, listId), [inventoryId, listId]);

  const matches = useLiveCollection(cacheKeys.resource("inventory", inventoryId), load, cacheKeys.resource("list", listId));

  useEffect(() => {
    if (revealed || matches.loading) return;

    if (matches.error || matches.data.length > 0) {
      setRevealed(true);
    } else {
      onClose();
    }
  }, [revealed, matches.loading, matches.error, matches.data.length, onClose()]);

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

  if (!revealed) return null;

  return (
    <SelectionDialog
      visible
      title={`Match with ${targetName}`}
      description="Matched items share a name, but keep their own quantities and notes."
      closeLabel="Done"
      emptyMessage={matches.error ? "Matches unavailable" : "Nothing to match yet"}
      emptyHint={matches.error ? undefined : "Unmatched items with the same name will appear here."}
      options={matches.data.map((match) => ({
        id: match.inventory_item_id,
        label: match.list_name === match.inventory_name ? `Connect ${match.list_name}` : `Connect ${match.inventory_name} → ${match.list_name}`,
      }))}
      loading={matches.loading}
      busy={matches.mutating}
      disabled={busy || !!matches.error}
      error={error ?? matches.error}
      onSelect={connect}
      onClose={onClose}
    />
  );
}
