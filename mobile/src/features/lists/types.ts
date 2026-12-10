import type { ResourceSummary, ResourceDetail } from "@/types/resources";
import type { Item, ItemInput } from "@/features/items/types";

export type ListItem = Item & {
  checked: boolean;
  saved_for_later: boolean;
};

export type ListDetail = ResourceDetail & {
  items: ListItem[];
  linked_inventories: ResourceSummary[];
};

export type ListItemInput = ItemInput;

export type ListItemChanges = Partial<
  ListItemInput & {
    checked: boolean;
    saved_for_later: boolean;
  }
>;

export type ListItemSection = "checked" | "saved_for_later";
