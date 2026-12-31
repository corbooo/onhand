import type { Item, ItemDraft, ItemInput } from "@/features/items/types";
import type { ResourceDetail, ResourceSummary } from "@/types/resources";

export type InventoryItem = Item & { low_stock_threshold: number | null; folder_id: string | null };

export type InventoryDetail = ResourceDetail & { linked_lists: ResourceSummary[]; items: InventoryItem[]; folders: InventoryFolder[] };

export type InventoryItemDraft = ItemDraft & { lowStockThreshold: string };

export type InventoryItemInput = ItemInput & { low_stock_threshold: number | null; folder_id?: string | null };

export type InventoryItemChanges = Partial<InventoryItemInput>;

export type InventoryFolder = { id: string; name: string };
