import MessageDialog from "@/components/dialogs/MessageDialog";
import SelectionDialog from "@/components/dialogs/SelectionDialog";
import InventoryMatchDialog from "@/features/inventories/components/InventoryMatchDialog";

import type { ItemMatch } from "@/features/items/types";
import type { useResourceConnections } from "@/features/spaces/hooks/useResourceConnections";
import type { ResourceType } from "@/types/resources";

type Props = {
  resourceId: string;
  resourceType: ResourceType;
  connections: ReturnType<typeof useResourceConnections>;
  disabled: boolean;
  busy: boolean;
  onMatch: (targetId: string, match: ItemMatch) => Promise<void>;
};

export default function ResourceConnectionDialogs({ resourceId, resourceType, connections, disabled, busy, onMatch }: Props) {
  const { mode, target, label, choices, loading, error, close, select, unlink } = connections;

  if (mode === "match" && target) {
    const inventoryId = resourceType === "inventory" ? resourceId : target.id;
    const listId = resourceType === "list" ? resourceId : target.id;

    return (
      <InventoryMatchDialog
        key={`${inventoryId}:${listId}`}
        inventoryId={inventoryId}
        listId={listId}
        targetName={target.name}
        busy={disabled}
        onConfirm={(match) => onMatch(target.id, match)}
        onClose={close}
      />
    );
  }

  if (mode === "unlink" && target) {
    return (
      <MessageDialog
        visible
        title={`Unlink ${label}?`}
        message={`Remove the connection to "${target.name}"? Both resources and their items will be preserved.`}
        confirmLabel="Unlink"
        destructive
        busy={busy}
        disabled={disabled}
        error={error}
        onConfirm={unlink}
        onClose={close}
      />
    );
  }

  return (
    <SelectionDialog
      visible={mode !== null}
      title={mode === "match" ? `Match with ${label}` : mode === "unlink" ? `Unlink ${label}` : `Link ${label}`}
      options={choices.map((item) => ({ id: item.id, label: item.name }))}
      loading={loading}
      busy={busy}
      disabled={disabled}
      error={error}
      emptyMessage={mode === "link" ? `No unlinked ${label === "List" ? "lists" : "inventories"} in this Space` : "No connected resources"}
      onSelect={select}
      onClose={close}
    />
  );
}
