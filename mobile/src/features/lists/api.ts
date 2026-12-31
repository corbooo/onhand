import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import type { ListImportItem } from "@/features/items/exchange/format";
import type { ItemMatch } from "@/features/items/types";
import type { ListItem, ListDetail, ListItemInput, ListItemChanges, ListItemSection } from "@/features/lists/types";

export function getListDetail(listId: string): Promise<ListDetail> {
  return apiGet<ListDetail>(`/lists/${listId}`);
}

export function createListItem(listId: string, data: ListItemInput, catalogId?: string): Promise<ListItem> {
  return apiPost<ListItem>(`/lists/${listId}/items`, { ...data, catalog_id: catalogId });
}

export function importListItems(listId: string, items: ListImportItem[]): Promise<ListItem[]> {
  return apiPost<ListItem[]>(`/lists/${listId}/items/import`, { items });
}

export function updateListItem(listId: string, itemId: string, changes: ListItemChanges): Promise<ListItem> {
  return apiPatch<ListItem>(`/lists/${listId}/items/${itemId}`, changes);
}

export function deleteListItem(listId: string, itemId: string): Promise<void> {
  return apiDelete<void>(`/lists/${listId}/items/${itemId}`);
}

export function restoreListSection(listId: string, section: ListItemSection): Promise<string[]> {
  return apiPatch<string[]>(`/lists/${listId}/items/sections/${section}`, {});
}

export function deleteListSection(listId: string, section: ListItemSection): Promise<string[]> {
  return apiDelete<string[]>(`/lists/${listId}/items/sections/${section}`);
}

export function reorderListItems(listId: string, itemIds: string[]): Promise<void> {
  return apiPatch<void>(`/lists/${listId}/items/reorder`, { item_ids: itemIds });
}

export function transferListItems(listId: string, itemIds: string[], inventoryId: string, matches: ItemMatch[] = []): Promise<void> {
  return apiPost<void>(`/lists/${listId}/items/sections/checked/transfer`, { item_ids: itemIds, inventory_id: inventoryId, matches });
}

export type LinkedInventoryItem = {
  id: string;
  catalog_id: string;
  name: string;
  inventory_name: string;
  folder_name: string | null;
  quantity: number | null;
  unit: string | null;
  already_listed: boolean;
};

export function getLinkedInventoryItems(listId: string) {
  return apiGet<LinkedInventoryItem[]>(`/lists/${listId}/inventory-items`);
}
