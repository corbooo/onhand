import { useCallback, useState } from "react";

import type { InventoryDetail } from "@/features/inventories/types";
import { getSpaceResources } from "@/features/spaces/api";

import { useCachedCollection } from "@/hooks/useCachedCollection";
import { cacheKeys } from "@/lib/cache";
import { getErrorMessage } from "@/lib/errors";

type LinkMode = "link" | "unlink";

export function useInventoryLink(inventory: InventoryDetail | null, busy: boolean, persistLink: (listId: string | null) => Promise<void>) {
  const [dialog, setDialog] = useState<LinkMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  const spaceId = inventory?.space_id;
  const linkedListId = inventory?.linked_list_id;
  const needsLists = !!linkedListId || dialog === "link";

  const loadResources = useCallback(() => (spaceId ? getSpaceResources(spaceId) : Promise.resolve([])), [spaceId]);

  const {
    data: resources,
    loading,
    refreshing,
    error: loadError,
    refreshError,
  } = useCachedCollection(spaceId && needsLists ? cacheKeys.spaceResources(spaceId) : null, loadResources);

  const lists = resources.filter((resource) => resource.type === "list");
  const linkedList = lists.find((list) => list.id === linkedListId);
  const listsUnavailable = !!(loadError || refreshError);

  const options = listsUnavailable ? [] : lists.map((list) => ({ id: list.id, label: list.name }));

  function open(mode: LinkMode) {
    if (!inventory || busy) return;

    setError(null);
    setDialog(mode);
  }

  function close() {
    setDialog(null);
  }

  async function update(listId: string | null) {
    if (!inventory || busy) return;

    if (listId === linkedListId) {
      close();
      return;
    }

    if (listId !== null && (loading || refreshing || listsUnavailable)) return;

    setError(null);

    try {
      await persistLink(listId);
      close();
    } catch (error) {
      setError(getErrorMessage(error, "Could not update link"));
    }
  }

  return {
    dialog,
    linkedListId,
    linkedList,
    linkedListName: linkedList?.name ?? "Linked list",
    options,
    loading: loading || refreshing,
    error,
    selectionError: error ?? loadError ?? refreshError,
    listsUnavailable,
    open,
    close,
    update,
  };
}
