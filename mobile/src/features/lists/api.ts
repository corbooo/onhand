import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import type { ListDetail, ListItem, ListItemChanges, ListItemInput } from "./types";

export function getListDetail(listId: string): Promise<ListDetail> {
  return apiGet<ListDetail>(`/lists/${listId}`);
}

export function createListItem(listId: string, data: ListItemInput): Promise<ListItem> {
  return apiPost<ListItem>(`/lists/${listId}/items`, data);
}

export function updateListItem(
  listId: string,
  itemId: string,
  changes: ListItemChanges,
): Promise<ListItem> {
  return apiPatch<ListItem>(`/lists/${listId}/items/${itemId}`, changes);
}

export function deleteListItem(listId: string, itemId: string): Promise<void> {
  return apiDelete<void>(`/lists/${listId}/items/${itemId}`);
}

export function deleteCheckedListItems(listId: string): Promise<string[]> {
  return apiDelete<string[]>(`/lists/${listId}/items/checked`);
}
