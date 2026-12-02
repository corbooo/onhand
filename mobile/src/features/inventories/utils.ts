import type { InventoryItem, InventoryItemDraft, InventoryItemInput } from "./types";

export const EMPTY_DRAFT: InventoryItemDraft = {
  name: "",
  quantity: "",
  unit: "",
  lowStockThreshold: "",
};

export function isLowStock(item: InventoryItem): boolean {
  return item.quantity !== null && item.low_stock_threshold !== null && item.quantity <= item.low_stock_threshold;
}

export function toInventoryDraft(item: InventoryItem): InventoryItemDraft {
  return {
    name: item.name,
    quantity: item.quantity?.toString() ?? "",
    unit: item.unit ?? "",
    lowStockThreshold: item.low_stock_threshold?.toString() ?? "",
  };
}

export function parseInventoryDraft(draft: InventoryItemDraft): InventoryItemInput {
  const name = draft.name.trim();
  const unit = draft.unit.trim() || null;
  const quantity = draft.quantity.trim() ? Number(draft.quantity) : null;
  const threshold = draft.lowStockThreshold.trim() ? Number(draft.lowStockThreshold) : null;

  if (!name) throw new Error("Item name cannot be blank");

  if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) throw new Error("Enter a valid quantity");

  if (threshold !== null && (!Number.isFinite(threshold) || threshold < 0))
    throw new Error("Enter a valid low-stock threshold");

  if (threshold !== null && quantity === null) throw new Error("A low-stock threshold requires a quantity");

  return {
    name,
    quantity,
    unit,
    low_stock_threshold: threshold,
  };
}
