import type { ResourceSummary, ResourceDetail } from "@/types/resources";

export type ListItem = {
  id: string;
  name: string;
  quantity: string;
  checked: boolean;
  saved_for_later: boolean;
};

export type ListSummary = ResourceSummary;

export type ListDetail = ResourceDetail & {
  items: ListItem[];
  linked_inventories: ResourceSummary[];
};

export type ListItemInput = {
  name: string;
  quantity: string;
};

export type ListItemChanges = Partial<
  ListItemInput & {
    checked: boolean;
    saved_for_later: boolean;
  }
>;

export type ListItemSection = "checked" | "saved_for_later";
