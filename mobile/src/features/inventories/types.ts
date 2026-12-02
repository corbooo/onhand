import type { ResourceDetail } from "@/types/resources";

export type InventoryItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  low_stock_threshold: number | null;
  folder_id: string | null;
};

export type InventoryDetail = ResourceDetail & {
  linked_list_id: string | null;
  items: InventoryItem[];
  folders: InventoryFolder[];
};

export type InventoryItemDraft = {
  name: string;
  quantity: string;
  unit: string;
  lowStockThreshold: string;
};

export type InventoryItemInput = {
  name: string;
  quantity: number | null;
  unit: string | null;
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
