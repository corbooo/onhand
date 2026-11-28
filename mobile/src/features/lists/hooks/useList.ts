import { useResourceDetail } from "@/hooks/useResourceDetail";

import {
  createListItem,
  deleteListItem,
  getListDetail,
  updateListItem,
  restoreListSection,
  deleteListSection,
  reorderListItems,
} from "@/features/lists/api";

import type {
  ListItem,
  ListDetail,
  ListItemChanges,
  ListItemInput,
  ListItemSection,
} from "@/features/lists/types";

export function useList(listId: string | undefined) {
  const {
    data: list,
    loading,
    error,
    userId,
    busy,
    blocking,
    pendingItemIds,
    mutate,
    insertItem,
    removeResourceItem,
    mutateItem,
  } = useResourceDetail<ListItem, ListDetail>(listId, getListDetail);

  function createItem(input: ListItemInput) {
    return insertItem(
      {
        id: "pending",
        ...input,
        checked: false,
        saved_for_later: false,
      },
      (current) => createListItem(current.id, input),
    );
  }

  function updateItem(itemId: string, changes: ListItemChanges) {
    return mutateItem(
      itemId,
      (item) => ({
        ...item,
        ...changes,
        checked: changes.saved_for_later ? false : (changes.checked ?? item.checked),
        saved_for_later: changes.checked
          ? false
          : (changes.saved_for_later ?? item.saved_for_later),
      }),
      (current) => updateListItem(current.id, itemId, changes),
    );
  }

  function deleteItem(itemId: string) {
    return removeResourceItem(itemId, (current) => deleteListItem(current.id, itemId));
  }

  function restoreSection(section: ListItemSection) {
    return mutate(
      async (current) => {
        const restored = new Set(await restoreListSection(current.id, section));

        return {
          ...current,
          items: current.items.map((item) =>
            restored.has(item.id) ? { ...item, checked: false, saved_for_later: false } : item,
          ),
        };
      },
      (current) => ({
        ...current,
        items: current.items.map((item) =>
          item[section] ? { ...item, checked: false, saved_for_later: false } : item,
        ),
      }),
    );
  }

  function deleteSection(section: ListItemSection) {
    return mutate(
      async (current) => {
        const deleted = new Set(await deleteListSection(current.id, section));

        return {
          ...current,
          items: current.items.filter((item) => !deleted.has(item.id)),
        };
      },
      (current) => ({
        ...current,
        items: current.items.filter((item) => !item[section]),
      }),
    );
  }

  async function reorderItems(activeIds: string[]) {
    if (!list) throw new Error("List is not ready");

    const activeItems = new Map(
      list.items
        .filter((item) => !item.checked && !item.saved_for_later)
        .map((item) => [item.id, item]),
    );

    if (
      activeIds.length !== activeItems.size ||
      new Set(activeIds).size !== activeIds.length ||
      activeIds.some((id) => !activeItems.has(id))
    ) {
      throw new Error("List items have changed");
    }

    const orderedItems = activeIds.map((id) => activeItems.get(id)!);

    let index = 0;

    const reordered = {
      ...list,
      items: list.items.map((item) =>
        item.checked || item.saved_for_later ? item : orderedItems[index++],
      ),
    };

    return mutate(
      async (current) => {
        await reorderListItems(
          current.id,
          reordered.items.map((item) => item.id),
        );

        return reordered;
      },
      () => reordered,
    );
  }

  return {
    list,
    loading,
    error,
    userId,
    busy,
    blocking,
    pendingItemIds,
    createItem,
    updateItem,
    deleteItem,
    restoreSection,
    deleteSection,
    reorderItems,
  };
}
