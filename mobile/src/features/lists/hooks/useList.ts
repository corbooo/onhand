import { confirmInventoryItemMatch, setResourceLink } from "@/features/inventories/api";
import { useResourceDetail } from "@/hooks/useResourceDetail";

import {
  createListItem,
  importListItems,
  deleteListItem,
  getListDetail,
  updateListItem,
  restoreListSection,
  deleteListSection,
  reorderListItems,
  transferListItems,
} from "@/features/lists/api";

import type { ListImportItem } from "@/features/items/exchange/format";
import type { ItemMatch } from "@/features/items/types";
import type { ListItem, ListDetail, ListItemChanges, ListItemInput, ListItemSection } from "@/features/lists/types";

export function useList(listId: string | undefined) {
  const {
    data: list,
    state,
    blocking,
    pendingItemIds,
    mutate,
    insertItem,
    removeResourceItem,
    reorderResourceItems,
    mutateItem,
  } = useResourceDetail<ListItem, ListDetail>(listId, getListDetail, "list");

  function createItem(input: ListItemInput, catalogId?: string) {
    return insertItem({ id: "pending", ...input, checked: false, saved_for_later: false }, (current) => createListItem(current.id, input, catalogId));
  }

  function importItems(items: ListImportItem[]) {
    return mutate(async (current) => {
      const imported = await importListItems(current.id, items);
      return { ...current, items: [...current.items, ...imported] };
    });
  }

  function updateItem(itemId: string, changes: ListItemChanges) {
    return mutateItem(
      itemId,
      (item) => ({
        ...item,
        ...changes,
        checked: changes.saved_for_later ? false : (changes.checked ?? item.checked),
        saved_for_later: changes.checked ? false : (changes.saved_for_later ?? item.saved_for_later),
      }),
      (current) => updateListItem(current.id, itemId, changes),
    );
  }

  function deleteItem(itemId: string) {
    return removeResourceItem(itemId, (current) => deleteListItem(current.id, itemId));
  }

  function transferItems(itemIds: string[], inventoryId: string, matches: ItemMatch[] = []) {
    return mutate(async (current) => {
      await transferListItems(current.id, itemIds, inventoryId, matches);

      const transferred = new Set(itemIds);

      return { ...current, items: current.items.filter((item) => !transferred.has(item.id)) };
    });
  }

  function updateLink(inventoryId: string, linked: boolean) {
    return mutate(async (current) => {
      await setResourceLink(inventoryId, current.id, linked);
      return getListDetail(current.id);
    });
  }

  function confirmMatch(inventoryId: string, match: ItemMatch) {
    return mutate(async (current) => {
      await confirmInventoryItemMatch(inventoryId, current.id, match);
      return getListDetail(current.id);
    });
  }

  function restoreSection(section: ListItemSection) {
    return mutate(
      async (current) => {
        const restored = new Set(await restoreListSection(current.id, section));

        return {
          ...current,
          items: current.items.map((item) => (restored.has(item.id) ? { ...item, checked: false, saved_for_later: false } : item)),
        };
      },
      (current) => ({ ...current, items: current.items.map((item) => (item[section] ? { ...item, checked: false, saved_for_later: false } : item)) }),
    );
  }

  function deleteSection(section: ListItemSection) {
    return mutate(
      async (current) => {
        const deleted = new Set(await deleteListSection(current.id, section));

        return { ...current, items: current.items.filter((item) => !deleted.has(item.id)) };
      },
      (current) => ({ ...current, items: current.items.filter((item) => !item[section]) }),
    );
  }

  function reorderItems(activeIds: string[]) {
    return reorderResourceItems(activeIds, reorderListItems, (item) => !item.checked && !item.saved_for_later);
  }

  return {
    list,
    ...state,
    blocking,
    pendingItemIds,
    createItem,
    importItems,
    updateItem,
    deleteItem,
    transferItems,
    updateLink,
    confirmMatch,
    restoreSection,
    deleteSection,
    reorderItems,
  };
}
