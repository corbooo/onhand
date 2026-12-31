import type { InventoryItemInput } from "@/features/inventories/types";
import type { ListItemInput } from "@/features/lists/types";
import type { ResourceType } from "@/types/resources";

export const MAX_IMPORT_ITEMS = 200;
export const MAX_IMPORT_BYTES = 128 * 1024;
export const MAX_SOURCE_BYTES = 256 * 1024;

export type ListImportItem = ListItemInput & { checked: boolean; saved_for_later: boolean };
export type ImportItem = ListImportItem | InventoryItemInput;
export type ImportDraft = { name: string; quantity: string; unit: string; notes: string; status: string; threshold: string; folder: string };
export type ImportRow = { id: number; draft: ImportDraft; included: boolean };
export type Field = keyof ImportDraft;
export type ColumnMapping = Partial<Record<Field, number>>;

export const fieldLabels: Record<Field, string> = {
  name: "Name",
  quantity: "Quantity",
  unit: "Unit",
  notes: "Notes",
  status: "Status",
  threshold: "Low-stock threshold",
  folder: "Folder",
};

export const fieldHeaders: Record<Field, string> = {
  name: "name",
  quantity: "quantity",
  unit: "unit",
  notes: "notes",
  status: "status",
  threshold: "low_stock_threshold",
  folder: "folder",
};

export function importFields(type: ResourceType): Field[] {
  const common: Field[] = ["name", "quantity", "unit", "notes"];
  return type === "list" ? [...common, "status"] : [...common, "threshold", "folder"];
}

export function emptyDraft(): ImportDraft {
  return { name: "", quantity: "", unit: "", notes: "", status: "", threshold: "", folder: "" };
}

export function byteLength(value: string): number {
  let bytes = 0;
  for (const char of value) {
    const code = char.codePointAt(0)!;
    bytes += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
  }
  return bytes;
}

export const normalizeName = (value: string) => value.trim().toLowerCase();

export function checkSource(source: string) {
  if (!source.trim()) throw new Error("Paste some items or choose a file first.");
  if (byteLength(source) > MAX_SOURCE_BYTES) throw new Error("The source is too large. Import up to 256 KiB at a time.");
  if (source.includes("\0")) throw new Error("This file contains binary data. Use a UTF-8 text or CSV file.");
}

export function checkCount(count: number) {
  if (count === 0) throw new Error("No items found.");
  if (count > MAX_IMPORT_ITEMS) throw new Error(`Import up to ${MAX_IMPORT_ITEMS} items at a time.`);
}

// One vocabulary for all text formats and headerless column suggestions.
const units = [
  "fl oz",
  "fluid ounces",
  "fluid ounce",
  "lb",
  "lbs",
  "pound",
  "pounds",
  "kg",
  "kilogram",
  "kilograms",
  "g",
  "gram",
  "grams",
  "oz",
  "ounce",
  "ounces",
  "mg",
  "ml",
  "milliliter",
  "milliliters",
  "l",
  "liter",
  "liters",
  "litre",
  "litres",
  "gallon",
  "gallons",
  "gal",
  "qt",
  "quart",
  "quarts",
  "pt",
  "pint",
  "pints",
  "cup",
  "cups",
  "tbsp",
  "tsp",
  "bag",
  "bags",
  "box",
  "boxes",
  "pack",
  "packs",
  "packet",
  "packets",
  "bottle",
  "bottles",
  "can",
  "cans",
  "count",
  "ct",
  "pc",
  "pcs",
  "piece",
  "pieces",
  "each",
  "ea",
  "bunch",
  "bunches",
  "dozen",
  "carton",
  "cartons",
  "jar",
  "jars",
  "roll",
  "rolls",
  "case",
  "cases",
  "container",
  "containers",
  "pair",
  "pairs",
  "set",
  "sets",
  "unit",
  "units",
  "sheet",
  "sheets",
];

export const knownUnitPattern = [...units].sort((a, b) => b.length - a.length).join("|");
const knownUnits = new Set(units);
export const isKnownUnit = (value: string) => knownUnits.has(normalizeName(value).replace(/\s+/g, " "));
export const quantityPattern = "(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?";
export const numericPattern = new RegExp(`^${quantityPattern}$`, "i");
export const isQuantity = (value: string) => numericPattern.test(value.trim()) && Number.isFinite(Number(value));
