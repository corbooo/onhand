import type { InventoryFolder, InventoryItem, InventoryItemInput } from "@/features/inventories/types";
import type { ListItem, ListItemInput } from "@/features/lists/types";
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
export type ExportFormat = "text" | "csv";

const commonFields: Field[] = ["name", "quantity", "unit", "notes"];
export const fieldLabels: Record<Field, string> = {
  name: "Name",
  quantity: "Quantity",
  unit: "Unit",
  notes: "Notes",
  status: "Status",
  threshold: "Low-stock threshold",
  folder: "Folder",
};

const aliases: Record<Field, string[]> = {
  name: ["name", "item", "item name", "product", "product name", "description"],
  quantity: ["quantity", "qty", "amount", "count", "stock"],
  unit: ["unit", "units", "measurement", "uom"],
  notes: ["notes", "note", "details", "comments", "description"],
  status: ["status", "section", "state"],
  threshold: ["low stock threshold", "threshold", "minimum stock", "reorder level"],
  folder: ["folder", "folder name", "category", "location"],
};

const emptyDraft: ImportDraft = { name: "", quantity: "", unit: "", notes: "", status: "", threshold: "", folder: "" };
const csvHeaders = (type: ResourceType) =>
  type === "list" ? ["name", "quantity", "unit", "notes", "status"] : ["name", "quantity", "unit", "notes", "low_stock_threshold", "folder"];

export function importFields(type: ResourceType): Field[] {
  return type === "list" ? [...commonFields, "status"] : [...commonFields, "threshold", "folder"];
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

function checkSource(source: string) {
  if (!source.trim()) throw new Error("Paste some items or choose a file first.");
  if (byteLength(source) > MAX_SOURCE_BYTES) throw new Error("The source is too large. Import up to 256 KiB at a time.");
  if (source.includes("\0")) throw new Error("This file contains binary data. Use a UTF-8 text or CSV file.");
}

function checkCount(count: number) {
  if (count === 0) throw new Error("No items found.");
  if (count > MAX_IMPORT_ITEMS) throw new Error(`Import up to ${MAX_IMPORT_ITEMS} items at a time.`);
}

// CSV and spreadsheet TSV, including quoted fields, doubled quotes and multiline notes.
export function readDelimited(source: string, delimiter: "," | "\t"): string[][] {
  checkSource(source);
  const text = source.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let closed = false;

  function finishField() {
    row.push(field);
    field = "";
    closed = false;
  }

  function finishRow() {
    finishField();
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
    row = [];
  }

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else {
        field += char;
      }
    } else if (char === delimiter) {
      finishField();
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      finishRow();
    } else if (closed) {
      if (char !== " ") throw new Error("Unexpected text after a quoted CSV field.");
    } else if (char === '"' && field.trim() === "") {
      field = "";
      quoted = true;
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("A CSV field has an unclosed quote.");
  finishRow();
  return rows;
}

function detectDelimiter(source: string): "," | "\t" {
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"') quoted = !quoted;
    if (!quoted && char === "\t") return "\t";
    if (!quoted && (char === "\r" || char === "\n")) break;
  }
  return ",";
}

export function parseTable(source: string) {
  const [headers, ...rows] = readDelimited(source, detectDelimiter(source));
  if (!headers) throw new Error("No columns found.");
  checkCount(rows.length);
  if (headers.length > 30) throw new Error("Use a spreadsheet with no more than 30 columns.");
  if (rows.some((row) => row.length > headers.length))
    throw new Error("Some rows have more columns than the header. Check the spreadsheet for unquoted commas.");
  return { headers, rows: rows.map((row) => [...row, ...Array<string>(headers.length - row.length).fill("")]) };
}

export function suggestMapping(headers: string[], type: ResourceType): ColumnMapping {
  const normalized = headers.map((header) => normalizeName(header).replace(/[_-]/g, " "));
  const mapping: ColumnMapping = {};
  const used = new Set<number>();
  for (const field of importFields(type)) {
    for (const alias of aliases[field]) {
      const index = normalized.findIndex((name, i) => name === alias && !used.has(i));
      if (index >= 0) {
        mapping[field] = index;
        used.add(index);
        break;
      }
    }
  }
  return mapping;
}

export function looksLikeSpreadsheet(source: string, type: ResourceType): boolean {
  if (!source.includes("\n") || !/[,\t]/.test(source)) return false;
  try {
    const { headers } = parseTable(source);
    return headers.length > 1 && suggestMapping(headers, type).name !== undefined;
  } catch {
    return false;
  }
}

function protectedCell(value: string): string {
  return /^(?:'|\s*[=+\-@]|[\t\r\n])/.test(value) ? "'" + value : value;
}

function unprotectCell(value: string): string {
  return value.startsWith("'") && protectedCell(value.slice(1)) === value ? value.slice(1) : value;
}

export function tableDrafts(table: ReturnType<typeof parseTable>, mapping: ColumnMapping, type: ResourceType): ImportDraft[] {
  if (mapping.name === undefined) throw new Error("Choose the column containing item names.");
  const columns = Object.values(mapping);
  if (new Set(columns).size !== columns.length) throw new Error("Assign each column to only one field.");

  const ownFormat = (["list", "inventory"] as const).some((sourceType) => {
    const headers = csvHeaders(sourceType);
    return headers.length === table.headers.length && headers.every((header, i) => table.headers[i] === header);
  });
  return table.rows.map((row) => {
    const draft = { ...emptyDraft };
    for (const field of importFields(type)) {
      const index = mapping[field];
      if (index === undefined) continue;
      const value = row[index] ?? "";
      draft[field] = ownFormat ? unprotectCell(value) : value;
    }
    return draft;
  });
}

// Text is deliberately conservative. A quantity must be separated from the name.
function textDraft(line: string): ImportDraft {
  const unbulleted = line.trim().replace(/^[-*•]\s+/, "");
  const clean = unbulleted.replace(/^\[(?: |x|X)\]\s*/, "");
  const draft = { ...emptyDraft, name: clean, status: /^\[x\]/i.test(unbulleted) ? "checked" : "" };
  const match = clean.match(/^(\d+(?:\.\d+)?)(?:\s*[x×]\s+|\s+)(.+)$/);
  if (!match) return draft;

  const [, quantity, rest] = match;
  const withUnit = rest.match(
    /^(lb|lbs|kg|g|oz|mg|ml|l|liter|liters|litre|litres|gallon|gallons|qt|quarts|pt|pints|cup|cups|bag|bags|box|boxes|pack|packs|bottle|bottles|can|cans|count|pcs|pieces)\s+(.+)$/i,
  );
  return { ...draft, quantity, name: withUnit ? withUnit[2] : rest, unit: withUnit?.[1] ?? "" };
}

export function parseText(source: string): ImportDraft[] {
  checkSource(source);
  const lines = source
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const values = lines.length === 1 && lines[0].includes(",") ? (readDelimited(lines[0], ",")[0] ?? []) : lines;
  const drafts = values.map(textDraft).filter((draft) => draft.name !== "");
  checkCount(drafts.length);
  return drafts;
}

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
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) throw new Error(`${label} must be a non-negative number.`);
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

function csvCell(value: string | number | null) {
  const text = typeof value === "string" ? protectedCell(value) : (value?.toString() ?? "");
  return '"' + text.replace(/"/g, '""') + '"';
}

export function exportItems(type: ResourceType, items: (ListItem | InventoryItem)[], folders: InventoryFolder[], format: ExportFormat): string {
  if (format === "text") {
    return items.map((item) => [item.quantity, item.unit, item.name].filter((part) => part !== null && part !== "").join(" ")).join("\n");
  }
  return [
    csvHeaders(type).join(","),
    ...items.map((item) => {
      const common = [item.name, item.quantity, item.unit, item.notes];
      const extra =
        "checked" in item
          ? [item.saved_for_later ? "saved_for_later" : item.checked ? "checked" : "remaining"]
          : [item.low_stock_threshold, folders.find((folder) => folder.id === item.folder_id)?.name ?? ""];
      return [...common, ...extra].map(csvCell).join(",");
    }),
  ].join("\r\n");
}
