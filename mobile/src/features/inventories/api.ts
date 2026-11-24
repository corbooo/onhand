import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import type {
  InventoryDetail,
  InventoryItem,
  InventoryItemChanges,
  InventoryItemInput,
  InventoryLinkResult,
  LinkableList,
} from "./types";

export function getInventoryDetail(inventoryId: string): Promise<InventoryDetail> {
  return apiGet<InventoryDetail>(`/inventories/${inventoryId}`);
}

export function createInventoryItem(
  inventoryId: string,
  data: InventoryItemInput,
): Promise<InventoryItem> {
  return apiPost<InventoryItem>(`/inventories/${inventoryId}/items`, data);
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

export function getLinkableLists(spaceId: string): Promise<LinkableList[]> {
  return apiGet<LinkableList[]>(`/spaces/${spaceId}/lists`);
}

export function setInventoryLinkedList(
  inventoryId: string,
  linkedListId: string | null,
): Promise<InventoryLinkResult> {
  return apiPatch<InventoryLinkResult>(`/inventories/${inventoryId}/linked-list`, {
    linked_list_id: linkedListId,
  });
}
