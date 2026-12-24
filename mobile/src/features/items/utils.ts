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

export function parseQuantity(value: string): number | null {
  const quantity = value.trim() ? Number(value) : null;

  if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) {
    throw new Error("Enter a valid quantity");
  }

  return quantity;
}

export function parseItemDraft(draft: ItemDraft): ItemInput {
  const name = draft.name.trim();

  if (!name) throw new Error("Item name cannot be blank");

  return {
    name,
    quantity: parseQuantity(draft.quantity),
    unit: draft.unit.trim() || null,
    notes: draft.notes.trim() || null,
  };
}

export function formatQuantity(quantity: number | null, name: string | null): string {
  return [quantity, name].filter((value) => value !== null && value !== "").join(" ");
}

export function getChanges<T extends object>(original: T, updated: T): Partial<T> {
  const changes: Partial<T> = {};

  for (const key of Object.keys(updated) as (keyof T)[]) {
    if (original[key] !== updated[key]) {
      changes[key] = updated[key];
    }
  }

  return changes;
}
