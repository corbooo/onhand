import type { ResourceType } from "@/types/resources";

import {
  checkCount,
  checkSource,
  emptyDraft,
  fieldHeaders,
  importFields,
  isKnownUnit,
  isQuantity,
  normalizeName,
  type ColumnMapping,
  type Field,
  type ImportDraft,
} from "./model.ts";

export const delimiters = [
  { value: ",", label: "Comma (,)" },
  { value: "\t", label: "Tab" },
  { value: ";", label: "Semicolon (;)" },
  { value: "|", label: "Pipe (|)" },
] as const;
export type Delimiter = (typeof delimiters)[number]["value"];
export type DelimiterChoice = Delimiter | "auto";
type TableOptions = { delimiter?: DelimiterChoice; hasHeader?: boolean };
export type ImportTable = { headers: string[]; rows: string[][]; hasHeader: boolean; delimiter: Delimiter };

const aliases: Record<Field, string[]> = {
  name: ["name", "item", "item name", "product", "product name", "description"],
  quantity: ["quantity", "qty", "amount", "count", "stock"],
  unit: ["unit", "units", "measurement", "uom"],
  notes: ["notes", "note", "details", "comments", "description"],
  status: ["status", "section", "state"],
  threshold: ["low stock threshold", "threshold", "minimum stock", "reorder level"],
  folder: ["folder", "folder name", "category", "location"],
};

// Quoted cells, doubled quotes, CRLF and multiline notes. Null means line breaks only.
export function readDelimited(source: string, delimiter: Delimiter | null): string[][] {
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
      if (char !== " ") throw new Error("Unexpected text after a quoted field.");
    } else if (char === '"' && field.trim() === "") {
      field = "";
      quoted = true;
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("A field has an unclosed quote.");
  finishRow();
  return rows;
}

// Count delimiters outside quotes on the first nonempty record.
export function detectDelimiter(source: string): Delimiter | null {
  const counts: Record<Delimiter, number> = { ",": 0, "\t": 0, ";": 0, "|": 0 };
  let quoted = false;
  for (const char of source.replace(/^\uFEFF/, "").replace(/^(?: *\r?\n)+/, "")) {
    if (char === '"') quoted = !quoted;
    if (quoted) continue;
    if (char === "\r" || char === "\n") break;
    if (char === "," || char === "\t" || char === ";" || char === "|") counts[char]++;
  }
  const candidates: Delimiter[] = ["\t", "|", ";", ","];
  return candidates.reduce<Delimiter | null>((best, candidate) => (counts[candidate] > (best ? counts[best] : 0) ? candidate : best), null);
}

export function parseTable(source: string, options: TableOptions = {}): ImportTable {
  const delimiter = options.delimiter && options.delimiter !== "auto" ? options.delimiter : (detectDelimiter(source) ?? ",");
  const hasHeader = options.hasHeader ?? true;
  const data = readDelimited(source, delimiter);
  const headers = hasHeader ? (data.shift() ?? []) : [];
  checkCount(data.length);
  const width = hasHeader ? headers.length : Math.max(...data.map((row) => row.length));
  if (width > 30) throw new Error("Use no more than 30 columns.");
  if (data.some((row) => row.length > width)) throw new Error("Some rows have more columns than the header. Check the separator and quotes.");
  return {
    headers: hasHeader ? headers : Array.from({ length: width }, (_, index) => `Column ${index + 1}`),
    rows: data.map((row) => [...row, ...Array<string>(width - row.length).fill("")]),
    hasHeader,
    delimiter,
  };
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

export function suggestTableMapping(table: ImportTable, type: ResourceType): ColumnMapping {
  if (table.hasHeader) return suggestMapping(table.headers, type);

  // Only infer columns that consistently look like numbers or known units.
  // The mapping step always lets the user adjust these suggestions.
  const columns = table.headers.map((_, index) => table.rows.map((row) => row[index].trim()).filter(Boolean));
  const matchColumn = (matches: (value: string) => boolean, excluded: number[] = []) =>
    columns.findIndex((values, index) => !excluded.includes(index) && values.length > 0 && values.every(matches));

  const quantity = matchColumn(isQuantity);
  const unit = matchColumn(isKnownUnit, [quantity]);
  const name = columns.findIndex((values, index) => index !== quantity && index !== unit && values.length > 0);
  const mapping: ColumnMapping = { name: name >= 0 ? name : 0 };
  if (quantity >= 0 && quantity !== mapping.name) mapping.quantity = quantity;
  if (unit >= 0 && unit !== mapping.name) mapping.unit = unit;
  return mapping;
}

export function protectedCell(value: string): string {
  return /^(?:'|\s*[=+\-@]|[\t\r\n])/.test(value) ? "'" + value : value;
}

function unprotectCell(value: string): string {
  return value.startsWith("'") && protectedCell(value.slice(1)) === value ? value.slice(1) : value;
}

export function tableDrafts(table: ImportTable, mapping: ColumnMapping, type: ResourceType): ImportDraft[] {
  if (mapping.name === undefined) throw new Error("Choose the column containing item names.");
  const columns = Object.values(mapping);
  if (new Set(columns).size !== columns.length) throw new Error("Assign each column to only one field.");
  if (columns.some((index) => !Number.isInteger(index) || index < 0 || index >= table.headers.length)) throw new Error("Choose a valid column.");

  // OnHand's canonical headers remain recognizable even after reordering or omitting columns.
  const known = Object.values(fieldHeaders);
  const ownFormat =
    table.hasHeader &&
    table.headers.includes("name") &&
    new Set(table.headers).size === table.headers.length &&
    table.headers.every((header) => known.includes(header));
  return table.rows.map((row) => {
    const draft = emptyDraft();
    for (const field of importFields(type)) {
      const index = mapping[field];
      if (index === undefined) continue;
      const value = row[index] ?? "";
      draft[field] = ownFormat ? unprotectCell(value) : value;
    }
    return draft;
  });
}

export function quoteCell(value: string): string {
  return '"' + value.replace(/"/g, '""') + '"';
}

export function detectTableInput(source: string, type: ResourceType, filename = ""): { hasHeader: boolean } | null {
  try {
    const spreadsheet = /\.(csv|tsv)$/i.test(filename);
    const delimiter = detectDelimiter(source) ?? (spreadsheet ? "," : null);
    if (!delimiter) return null;
    const rows = readDelimited(source, delimiter);
    const first = rows[0];
    if (!first) return null;
    // A filename indicates a table, but it doesn't guarantee a header.
    if (spreadsheet) return { hasHeader: rows.length > 1 && suggestMapping(first, type).name !== undefined };
    if (first.length < 2) return null;
    if (rows.length > 1 && suggestMapping(first, type).name !== undefined) return { hasHeader: true };
    // Tabs and pipes usually represent explicit field boundaries; comma or
    // semicolon rows need more evidence to avoid treating ordinary lists as tables.
    if (delimiter === "\t" || delimiter === "|") return { hasHeader: false };
    const consistent = rows.length > 1 && rows.every((row) => row.length === first.length);
    const numericColumn = first.some((_, index) => rows.every((row) => isQuantity(row[index] ?? "")));
    return consistent && numericColumn ? { hasHeader: false } : null;
  } catch {
    return null;
  }
}
