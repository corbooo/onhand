import type { InventoryFolder, InventoryItem } from "@/features/inventories/types";
import type { ListItem } from "@/features/lists/types";
import type { ResourceType } from "@/types/resources";

import { protectedCell, quoteCell, type Delimiter } from "./delimited.ts";
import { fieldHeaders, importFields, type Field } from "./model.ts";
import { serializeTextRows, type ItemSeparator } from "./plainText.ts";

export type ExportFormat = "text" | "csv";
export type TextExportOrder = "quantity-first" | "name-first" | "quantity-name";
export type TextExportOptions = { order: TextExportOrder; separator: ItemSeparator; includeQuantity: boolean; includeUnit: boolean };
export type TableExportOptions = { delimiter: Delimiter; fields: Field[] };
type ExportOptions = { text?: TextExportOptions; table?: TableExportOptions };

export const defaultTextExport: TextExportOptions = { order: "quantity-first", separator: "lines", includeQuantity: true, includeUnit: true };
export function defaultTableExport(type: ResourceType): TableExportOptions {
  return { delimiter: ",", fields: importFields(type) };
}

type ExportItem = ListItem | InventoryItem;

function fieldValues(item: ExportItem, folderNames: Map<string, string>): Record<Field, string | number | null> {
  return {
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    notes: item.notes,
    status: "checked" in item ? (item.saved_for_later ? "saved_for_later" : item.checked ? "checked" : "remaining") : null,
    threshold: "low_stock_threshold" in item ? item.low_stock_threshold : null,
    folder: "folder_id" in item ? (item.folder_id ? (folderNames.get(item.folder_id) ?? null) : null) : null,
  };
}

function exportText(items: ExportItem[], options: TextExportOptions): string {
  const rows = items.map((item) => {
    const quantity = options.includeQuantity ? item.quantity : null;
    const unit = options.includeUnit ? item.unit : null;
    const parts =
      options.order === "name-first"
        ? [item.name, quantity, unit]
        : options.order === "quantity-name"
          ? [quantity, item.name, unit]
          : [quantity, unit, item.name];
    return parts.filter((part) => part !== null && part !== "").join(" ");
  });
  return serializeTextRows(rows, options.separator);
}

function csvCell(value: string | number | null) {
  const text = typeof value === "string" ? protectedCell(value) : (value?.toString() ?? "");
  return quoteCell(text);
}

export function exportItems(
  type: ResourceType,
  items: ExportItem[],
  folders: InventoryFolder[],
  format: ExportFormat,
  options: ExportOptions = {},
): string {
  if (format === "text") return exportText(items, options.text ?? defaultTextExport);
  const { delimiter, fields } = options.table ?? defaultTableExport(type);
  const folderNames = new Map(folders.map(({ id, name }) => [id, name]));
  const validFields = new Set(importFields(type));
  const selected = [...new Set(fields)].filter((field) => validFields.has(field));
  if (!selected.includes("name")) selected.unshift("name");
  return [
    selected.map((field) => fieldHeaders[field]).join(delimiter),
    ...items.map((item) => {
      const values = fieldValues(item, folderNames);
      return selected.map((field) => csvCell(values[field])).join(delimiter);
    }),
  ].join("\r\n");
}

export function exportFileType(format: ExportFormat, delimiter: Delimiter) {
  if (format === "text" || delimiter === "|") return { extension: ".txt", mimeType: "text/plain" };
  if (delimiter === "\t") return { extension: ".tsv", mimeType: "text/tab-separated-values" };
  return { extension: ".csv", mimeType: "text/csv" };
}
