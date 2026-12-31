import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildImport,
  byteLength,
  exportItems,
  looksLikeSpreadsheet,
  parseTable,
  parseText,
  prepareRows,
  suggestMapping,
  tableDrafts,
  validateDraft,
  MAX_IMPORT_BYTES,
} from "../src/features/items/exchange/format.ts";

const listItem = (name, extra = {}) => ({
  id: "item",
  name,
  quantity: null,
  unit: null,
  notes: null,
  checked: false,
  saved_for_later: false,
  ...extra,
});

test("plain text parses quantities conservatively and supports comma lists", () => {
  const entries = parseText("- 3 lb Sweet potatoes\n2% Milk\n- [x] 2 Apples\nBread");
  assert.deepEqual(
    entries.map(({ name, quantity, unit, status }) => ({ name, quantity, unit, status })),
    [
      { name: "Sweet potatoes", quantity: "3", unit: "lb", status: "" },
      { name: "2% Milk", quantity: "", unit: "", status: "" },
      { name: "Apples", quantity: "2", unit: "", status: "checked" },
      { name: "Bread", quantity: "", unit: "", status: "" },
    ],
  );
  assert.deepEqual(
    parseText('Milk, "Apples, red", Bread').map((row) => row.name),
    ["Milk", "Apples, red", "Bread"],
  );
});

test("CSV handles quoted commas, escaped quotes, BOM, multiline notes and missing trailing fields", () => {
  const source = '\uFEFFProduct,Amount,Measurement,Description\r\n"Apples, red",5,count,"Said ""yes""\nNext line"\r\nMilk,1';
  const table = parseTable(source);
  const mapping = suggestMapping(table.headers, "list");
  const drafts = tableDrafts(table, mapping, "list");
  assert.equal(drafts[0].name, "Apples, red");
  assert.equal(drafts[0].notes, 'Said "yes"\nNext line');
  assert.equal(drafts[1].unit, "");
  assert.equal(validateDraft(drafts[0], "list").quantity, 5);
  assert.equal(looksLikeSpreadsheet(source, "list"), true);
  assert.equal(looksLikeSpreadsheet("Milk\nBread", "list"), false);
});

test("TSV manual mapping supports unfamiliar headers", () => {
  const table = parseTable("Goods\tHow many\tComments\nRice\t0\tWhite");
  assert.equal(suggestMapping(table.headers, "inventory").name, undefined);
  const [draft] = tableDrafts(table, { name: 0, quantity: 1, notes: 2 }, "inventory");
  assert.deepEqual(validateDraft(draft, "inventory"), {
    name: "Rice",
    quantity: 0,
    unit: null,
    notes: "White",
    low_stock_threshold: null,
    folder_id: null,
  });
});

test("invalid file structures and excessively large imports are rejected", () => {
  assert.throws(() => parseTable('Name,Quantity\n"Milk,1'), /unclosed/);
  assert.throws(() => parseTable("Name,Quantity\nMilk,1,extra"), /more columns/);
  assert.throws(() => parseText("Milk\n".repeat(201)), /200 items/);
  assert.throws(() => parseText("milk\0"), /binary/);
  assert.throws(() => parseText("a".repeat(262145)), /too large/);
  assert.throws(() => parseText(","), /No items/);
});

test("possible duplicates are initially skipped but can be explicitly included", () => {
  const rows = prepareRows(parseText("Milk\nBread\n bread \nEggs"), ["MILK"]);
  assert.deepEqual(
    rows.map((row) => row.included),
    [false, true, false, true],
  );
  rows[0].included = true;
  assert.deepEqual(
    buildImport(rows, "list").entries.map((entry) => entry.name),
    ["Milk", "Bread", "Eggs"],
  );
});

test("validation reports individual rows and respects inventory folder boundaries", () => {
  const rows = prepareRows(parseText("Milk\nBread"), []);
  rows[0].draft.quantity = "-2";
  rows[1].draft.threshold = "3";
  assert.deepEqual(Object.keys(buildImport(rows, "inventory").errors), ["0", "1"]);
  rows[1].draft.quantity = "0";
  rows[1].draft.folder = "Shelf";
  const valid = buildImport(rows, "inventory", [{ id: "folder", name: "shelf" }]);
  assert.equal(valid.entries[0].folder_id, "folder");
  assert.equal(valid.entries[0].quantity, 0);
  assert.equal(valid.entries[0].low_stock_threshold, 3);
  assert.ok(buildImport(rows, "inventory").errors[1]);
});

test("CSV list round trip retains fields, status, unicode and formula-like text", () => {
  const items = [
    listItem("Apples, red", { quantity: 2, unit: "bags", notes: 'A "quote"\nSecond line', checked: true }),
    listItem("=1+1", { notes: "'quoted", saved_for_later: true }),
    listItem("🍎"),
  ];
  const csv = exportItems("list", items, [], "csv");
  assert.ok(csv.includes(String.fromCharCode(34, 39) + "=1+1" + String.fromCharCode(34)));
  const table = parseTable(csv);
  const restored = tableDrafts(table, suggestMapping(table.headers, "list"), "list").map((draft) => validateDraft(draft, "list"));
  assert.deepEqual(
    restored,
    items.map(({ id, ...item }) => item),
  );
});

test("inventory round trip uses target folder identity and preserves stock data", () => {
  const items = [{ id: "item", name: "Rice", quantity: 0, unit: "kg", notes: null, low_stock_threshold: 2, folder_id: "old" }];
  const csv = exportItems("inventory", items, [{ id: "old", name: "Shelf" }], "csv");
  const table = parseTable(csv);
  const drafts = tableDrafts(table, suggestMapping(table.headers, "inventory"), "inventory");
  const restored = validateDraft(drafts[0], "inventory", [{ id: "new", name: "Shelf" }]);
  assert.deepEqual(restored, { name: "Rice", quantity: 0, unit: "kg", notes: null, low_stock_threshold: 2, folder_id: "new" });
});

test("request size is measured in UTF-8 bytes", () => {
  assert.equal(byteLength("é🍎a"), Buffer.byteLength("é🍎a"));
  const rows = prepareRows(parseText(Array.from({ length: 200 }, (_, i) => "Item " + i).join("\n")), []);
  rows.forEach((row) => {
    row.draft.notes = "界".repeat(500);
  });
  const payload = buildImport(rows, "list");
  assert.ok(payload.message);
  assert.ok(byteLength(JSON.stringify({ items: payload.entries })) > MAX_IMPORT_BYTES);
});
