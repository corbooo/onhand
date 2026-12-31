import { detectDelimiter, quoteCell, readDelimited, type Delimiter } from "./delimited.ts";
import { checkCount, checkSource, emptyDraft, knownUnitPattern, quantityPattern, type ImportDraft } from "./model.ts";

export const textOrders = [
  { value: "auto", label: "Auto detect" },
  { value: "name-first", label: "Name, qty, unit" },
  { value: "quantity-first", label: "Qty, unit, name" },
  { value: "quantity-name", label: "Qty, name, unit" },
  { value: "name-only", label: "Name only" },
] as const;

export type TextOrder = (typeof textOrders)[number]["value"];
export const itemSeparators = [
  { value: "lines", label: "New lines" },
  { value: "comma", label: "Commas" },
  { value: "semicolon", label: "Semicolons" },
] as const;
export type ItemSeparator = (typeof itemSeparators)[number]["value"];
export type TextSeparator = ItemSeparator | "auto";

type TextImportOptions = { order?: TextOrder; separator?: TextSeparator };

const qty = quantityPattern;
const unit = `(?:${knownUnitPattern})`;
const prefixWithUnit = new RegExp(`^(${qty})\\s+(${unit})\\s+(.+)$`, "i");
const suffixWithUnit = new RegExp(`^(.+?)\\s+(${qty})\\s+(${unit})$`, "i");
const quantityNameUnit = new RegExp(`^(${qty})\\s+(.+?)\\s+(${unit})$`, "i");
const prefixQuantity = new RegExp(`^(${qty})(?:\\s*[x×]\\s+|\\s+)(.+)$`, "i");
const suffixMultiplier = new RegExp(`^(.+?)\\s+[x×]\\s*(${qty})$`, "i");
const suffixQuantity = new RegExp(`^(.+)\\s+(${qty})(?:\\s+(.+))?$`, "i");

// Only split a continuous line if it contains at least two complete item groups
// marked by a number and a known unit. Otherwise preserve it for review.
function splitContinuous(line: string, order: TextOrder): string[] {
  if (order !== "auto" && order !== "name-first" && order !== "quantity-first") return [line];
  const marker = new RegExp(`(?:^|\\s)(${qty})\\s+(${unit})(?=\\s|$)`, "gi");
  const matches = [...line.matchAll(marker)];
  if (matches.length < 2) return [line];

  const first = matches[0];
  const last = matches[matches.length - 1];
  const beginning = line.slice(0, first.index).trim();
  const end = line.slice(last.index + last[0].length).trim();

  const hasNames = (groups: string[]) => groups.every((name) => /[\p{L}]/u.test(name));
  const between = matches.slice(0, -1).map((match, i) => line.slice(match.index + match[0].length, matches[i + 1].index).trim());

  if (order !== "quantity-first" && beginning && !end && hasNames([beginning, ...between])) {
    return matches.map((match, i) => `${i === 0 ? beginning : between[i - 1]} ${match[1]} ${match[2]}`);
  }

  if (order !== "name-first" && !beginning && end && hasNames([...between, end])) {
    return matches.map((match, i) => `${match[1]} ${match[2]} ${i === matches.length - 1 ? end : between[i]}`);
  }

  return [line];
}

function stripBullet(line: string) {
  const unbulleted = line.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "");
  return { name: unbulleted.replace(/^(?:\[[ xX]\]|[☐☑☒✓✔])\s*/, ""), status: /^(?:\[x\]|[☑☒✓✔])/i.test(unbulleted) ? "checked" : "" };
}

function textDraft(name: string, order: TextOrder, status: string): ImportDraft {
  const draft = { ...emptyDraft(), name, status };
  if (order === "name-only") return draft;

  if (order === "auto" || order === "name-first") {
    const suffix = name.match(suffixWithUnit);
    if (suffix) return { ...draft, name: suffix[1], quantity: suffix[2], unit: suffix[3] };
    const multiplier = name.match(suffixMultiplier);
    if (multiplier) return { ...draft, name: multiplier[1], quantity: multiplier[2] };
  }

  if (order === "name-first") {
    // Explicit selection permits quantities without units and custom unit words.
    // Auto mode leaves ambiguous names ending in a bare number unchanged.
    const suffix = name.match(suffixQuantity);
    return suffix ? { ...draft, name: suffix[1], quantity: suffix[2], unit: suffix[3] ?? "" } : draft;
  }

  if (order === "auto" || order === "quantity-first") {
    const prefix = name.match(prefixWithUnit);
    if (prefix) return { ...draft, name: prefix[3], quantity: prefix[1], unit: prefix[2] };
  }

  if (order === "auto" || order === "quantity-name") {
    const suffix = name.match(quantityNameUnit);
    if (suffix) return { ...draft, name: suffix[2], quantity: suffix[1], unit: suffix[3] };
  }

  const prefix = name.match(prefixQuantity);
  return prefix ? { ...draft, name: prefix[2], quantity: prefix[1] } : draft;
}

function textDelimiter(source: string, separator: TextSeparator): Delimiter | null {
  if (separator === "lines") return null;
  if (separator === "comma") return ",";
  if (separator === "semicolon") return ";";
  // Prefer existing line breaks. On one line, allow a comma or semicolon list.
  if (/[\r\n]/.test(source.trim())) return null;
  const detected = detectDelimiter(source);
  return detected === "," || detected === ";" ? detected : null;
}

export function parseText(source: string, options: TextImportOptions = {}): ImportDraft[] {
  checkSource(source);
  const order = options.order ?? "auto";
  const separator = options.separator ?? "auto";
  const delimiter = textDelimiter(source, separator);
  let values: string[];
  try {
    values = readDelimited(source, delimiter).flat();
  } catch (error) {
    // Plain notes can contain literal quotation marks. Keep those lines intact
    // if they are not valid quoted fields; separated formats remain strict.
    if (delimiter !== null) throw error;
    values = source.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
  }

  const drafts = values
    .flatMap((line) => {
      const { name, status } = stripBullet(line);
      const parts = separator === "auto" ? splitContinuous(name, order) : [name];
      return parts.map((part) => textDraft(part, order, status));
    })
    .filter((draft) => draft.name.trim() !== "");
  checkCount(drafts.length);
  return drafts;
}

export function serializeTextRows(rows: string[], separator: ItemSeparator): string {
  const joiner = separator === "comma" ? ", " : separator === "semicolon" ? "; " : "\n";
  // Quoting preserves delimiters in item names and multiline item names.
  return rows.map((row) => (/[,;\t|\r\n"]/.test(row) ? quoteCell(row) : row)).join(joiner);
}
