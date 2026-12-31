import type { InventoryFolder } from "@/features/inventories/types";
import type { ResourceType } from "@/types/resources";

import {
  byteLength,
  normalizeName,
  numericPattern,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ITEMS,
  type ImportDraft,
  type ImportItem,
  type ImportRow,
} from "./model.ts";

export function prepareRows(drafts: ImportDraft[], existingNames: string[]): ImportRow[] {
  const seen = new Set(existingNames.map(normalizeName));
  return drafts.map((draft, id) => {
    const key = normalizeName(draft.name);
    const duplicate = seen.has(key);
    seen.add(key);
    return { id, draft, included: !duplicate };
  });
}

export function possibleDuplicate(row: ImportRow, rows: ImportRow[], existingNames: string[]): boolean {
  const key = normalizeName(row.draft.name);
  return (
    !!key &&
    (existingNames.some((name) => normalizeName(name) === key) ||
      rows.some((other) => other.id !== row.id && normalizeName(other.draft.name) === key))
  );
}

function numberValue(value: string, label: string): number | null {
  const text = value.trim();
  if (!text) return null;
  if (!numericPattern.test(text)) throw new Error(`${label} must be a non-negative number.`);
  const number = Number(text);
  if (!Number.isFinite(number)) throw new Error(`${label} is too large.`);
  return number;
}

export function validateDraft(draft: ImportDraft, type: ResourceType, folders: InventoryFolder[] = []): ImportItem {
  const name = draft.name.trim();
  const unit = draft.unit.trim();
  const notes = draft.notes.trim();
  if (!name || name.length > 100) throw new Error("Name must contain 1–100 characters.");
  if (unit.length > 50) throw new Error("Unit must contain at most 50 characters.");
  if (notes.length > 500) throw new Error("Notes must contain at most 500 characters.");
  if ([name, unit, notes].some((value) => value.includes("\0"))) throw new Error("Remove invalid characters.");
  const quantity = numberValue(draft.quantity, "Quantity");
  const common = { name, quantity, unit: unit || null, notes: notes || null };

  if (type === "list") {
    const status = normalizeName(draft.status).replace(/[_-]/g, " ");
    const checked = ["checked", "purchased"].includes(status);
    const saved = ["saved", "saved for later"].includes(status);
    if (!checked && !saved && !["", "remaining", "active"].includes(status)) throw new Error("Choose Remaining, Checked or Saved for later.");
    return { ...common, checked, saved_for_later: saved };
  }

  const threshold = numberValue(draft.threshold, "Low-stock threshold");
  if (quantity === null && threshold !== null) throw new Error("A low-stock threshold requires a quantity.");
  const folderName = normalizeName(draft.folder);
  const matching = folderName ? folders.filter((folder) => normalizeName(folder.name) === folderName) : [];
  if (folderName && matching.length !== 1) throw new Error("Choose a unique existing folder or leave the folder blank.");
  return { ...common, low_stock_threshold: threshold, folder_id: matching[0]?.id ?? null };
}

export function buildImport(rows: ImportRow[], type: ResourceType, folders: InventoryFolder[] = []) {
  const entries: ImportItem[] = [];
  const errors: Record<number, string> = {};
  for (const row of rows) {
    if (!row.included) continue;
    try {
      entries.push(validateDraft(row.draft, type, folders));
    } catch (error) {
      errors[row.id] = error instanceof Error ? error.message : "Invalid item";
    }
  }
  const message =
    entries.length > MAX_IMPORT_ITEMS
      ? `Import up to ${MAX_IMPORT_ITEMS} items at a time.`
      : byteLength(JSON.stringify({ items: entries })) > MAX_IMPORT_BYTES
        ? "The import exceeds the server's 128 KiB limit. Import fewer items at a time."
        : null;
  return { entries, errors, message };
}
