import type { Item, ItemInput } from "@/features/items/types";
import type { ResourceDetail, ResourceSummary } from "@/types/resources";

export type ListItem = Item & { checked: boolean; saved_for_later: boolean };

export type ListDetail = ResourceDetail & { items: ListItem[]; linked_inventories: ResourceSummary[] };

export type ListItemInput = ItemInput;

export type ListItemChanges = Partial<ListItemInput & { checked: boolean; saved_for_later: boolean }>;

export type ListItemSection = "checked" | "saved_for_later";
