import type { InventoryFolder, InventoryItem, InventoryItemDraft, InventoryItemInput } from "@/features/inventories/types";
import { EMPTY_ITEM_DRAFT, parseItemDraft, toItemDraft } from "@/features/items/utils";

export const EMPTY_DRAFT: InventoryItemDraft = { ...EMPTY_ITEM_DRAFT, lowStockThreshold: "" };

export function isLowStock(item: InventoryItem): boolean {
  return item.quantity !== null && item.low_stock_threshold !== null && item.quantity <= item.low_stock_threshold;
}

export function toInventoryDraft(item: InventoryItem): InventoryItemDraft {
  return { ...toItemDraft(item), lowStockThreshold: item.low_stock_threshold?.toString() ?? "" };
}

export function parseInventoryDraft(draft: InventoryItemDraft): InventoryItemInput {
  const input = parseItemDraft(draft);

  const threshold = draft.lowStockThreshold.trim() ? Number(draft.lowStockThreshold) : null;

  if (threshold !== null && (!Number.isFinite(threshold) || threshold < 0)) throw new Error("Enter a valid low-stock threshold");

  if (threshold !== null && input.quantity === null) throw new Error("A low-stock threshold requires a quantity");

  return { ...input, low_stock_threshold: threshold };
}

export const ROOT_DESTINATION = "root";

export function folderDestinations(folders: InventoryFolder[], currentId: string | null) {
  const options = folders.filter((folder) => folder.id !== currentId).map((folder) => ({ id: folder.id, label: folder.name }));
  if (currentId) options.unshift({ id: ROOT_DESTINATION, label: "Inventory root" });
  return options;
}
