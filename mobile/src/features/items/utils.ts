import { Item, ItemDraft, ItemInput } from "@/features/items/types";

export const EMPTY_ITEM_DRAFT: ItemDraft = {
  name: "",
  quantity: "",
  unit: "",
  notes: "",
};

export function toItemDraft(item: Item): ItemDraft {
  return {
    name: item.name,
    quantity: item.quantity?.toString() ?? "",
    unit: item.unit ?? "",
    notes: item.notes ?? "",
  };
}

export function parseItemDraft(draft: ItemDraft): ItemInput {
  const name = draft.name.trim();
  const quantity = draft.quantity.trim() ? Number(draft.quantity) : null;

  if (!name) throw new Error("Item name cannot be blank");

  if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) throw new Error("Enter a valid quantity");

  return {
    name,
    quantity,
    unit: draft.unit.trim() || null,
    notes: draft.notes.trim() || null,
  };
}

export function formatQuantity(quantity: number | null, name: string | null): string {
  return [quantity, name].filter((value) => value !== null && value !== "").join(" ");
}
