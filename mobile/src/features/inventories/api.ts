import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import type {
  InventoryDetail,
  InventoryItem,
  InventoryItemChanges,
  InventoryItemInput,
  InventoryLinkResult,
  InventoryFolder,
} from "@/features/inventories/types";

import type { ItemMatch } from "@/features/items/types";
import type { ListItem } from "@/features/lists/types";

export function getInventoryDetail(inventoryId: string): Promise<InventoryDetail> {
  return apiGet<InventoryDetail>(`/inventories/${inventoryId}`);
}

export function createInventoryItem(
  inventoryId: string,
  data: InventoryItemInput,
  catalogId?: string,
): Promise<InventoryItem> {
  return apiPost<InventoryItem>(`/inventories/${inventoryId}/items`, { ...data, catalog_id: catalogId });
}

export function updateInventoryItem(
  inventoryId: string,
  itemId: string,
  changes: InventoryItemChanges,
): Promise<InventoryItem> {
  return apiPatch<InventoryItem>(`/inventories/${inventoryId}/items/${itemId}`, changes);
}

export function deleteInventoryItem(inventoryId: string, itemId: string): Promise<void> {
  return apiDelete<void>(`/inventories/${inventoryId}/items/${itemId}`);
}

export function reorderInventoryItems(inventoryId: string, itemIds: string[]): Promise<void> {
  return apiPatch<void>(`/inventories/${inventoryId}/items/reorder`, {
    item_ids: itemIds,
  });
}

export function setInventoryLinkedList(inventoryId: string, linkedListId: string | null): Promise<InventoryLinkResult> {
  return apiPatch<InventoryLinkResult>(`/inventories/${inventoryId}/linked-list`, {
    linked_list_id: linkedListId,
  });
}

export function getInventoryItemMatches(inventoryId: string): Promise<ItemMatch[]> {
  return apiGet<ItemMatch[]>(`/inventories/${inventoryId}/item-matches`);
}

export function confirmInventoryItemMatch(inventoryId: string, match: ItemMatch): Promise<void> {
  return apiPost<void>(`/inventories/${inventoryId}/item-matches`, match);
}

export function createInventoryFolder(inventoryId: string, name: string): Promise<InventoryFolder> {
  return apiPost<InventoryFolder>(`/inventories/${inventoryId}/folders`, { name });
}

export function renameInventoryFolder(inventoryId: string, folderId: string, name: string): Promise<InventoryFolder> {
  return apiPatch<InventoryFolder>(`/inventories/${inventoryId}/folders/${folderId}`, { name });
}

export function deleteInventoryFolder(inventoryId: string, folderId: string): Promise<void> {
  return apiDelete<void>(`/inventories/${inventoryId}/folders/${folderId}`);
}

export function reorderInventoryFolders(inventoryId: string, folderIds: string[]): Promise<void> {
  return apiPatch<void>(`/inventories/${inventoryId}/folders/reorder`, { folder_ids: folderIds });
}

export function restockInventoryItem(
  inventoryId: string,
  itemId: string,
  listId: string,
  quantity: number | null,
): Promise<ListItem> {
  return apiPost<ListItem>(`/inventories/${inventoryId}/items/${itemId}/restock`, { list_id: listId, quantity });
}
