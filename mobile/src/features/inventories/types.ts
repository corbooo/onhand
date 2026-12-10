import type { ResourceDetail } from "@/types/resources";
import type { Item, ItemDraft, ItemInput } from "@/features/items/types";

export type InventoryItem = Item & {
  low_stock_threshold: number | null;
  folder_id: string | null;
};

export type InventoryDetail = ResourceDetail & {
  linked_list_id: string | null;
  items: InventoryItem[];
  folders: InventoryFolder[];
};

export type InventoryItemDraft = ItemDraft & {
  lowStockThreshold: string;
};

export type InventoryItemInput = ItemInput & {
  low_stock_threshold: number | null;
  folder_id?: string | null;
};

export type InventoryItemChanges = Partial<InventoryItemInput>;

export type InventoryLinkResult = {
  linked_list_id: string | null;
};

export type InventoryFolder = {
  id: string;
  name: string;
};
