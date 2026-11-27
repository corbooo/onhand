import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import type {
  ListItem,
  ListSummary,
  ListDetail,
  ListItemInput,
  ListItemChanges,
  ListItemSection,
} from "./types";

export function getSpaceLists(spaceId: string): Promise<ListSummary[]> {
  return apiGet<ListSummary[]>(`/spaces/${spaceId}/lists`);
}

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

export function restoreListSection(listId: string, section: ListItemSection): Promise<string[]> {
  return apiPatch<string[]>(`/lists/${listId}/items/sections/${section}`, {});
}

export function deleteListSection(listId: string, section: ListItemSection): Promise<string[]> {
  return apiDelete<string[]>(`/lists/${listId}/items/sections/${section}`);
}

export function reorderListItems(listId: string, itemIds: string[]): Promise<void> {
  return apiPatch<void>(`/lists/${listId}/items/reorder`, {
    item_ids: itemIds,
  });
}
