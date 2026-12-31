import assert from "node:assert/strict";
import { test } from "node:test";

import { exportFileName, validateImportFile, validateImportText } from "../src/features/items/exchange/fileFormat.ts";
import {
  buildImport,
  byteLength,
  defaultTextExport,
  defaultTableExport,
  detectTableInput,
  duplicateRowIds,
  exportFileType,
  exportItems,
  parseTable,
  parseText,
  prepareRows,
  suggestMapping,
  suggestTableMapping,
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
  assert.deepEqual(detectTableInput(source, "list"), { hasHeader: true });
  assert.equal(detectTableInput("Milk\nBread", "list"), null);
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

const textTriples = (rows) => rows.map(({ name, quantity, unit }) => [name, quantity, unit]);

test("natural lists support either quantity position and preserve ambiguous names", () => {
  assert.deepEqual(textTriples(parseText("Grapes 5 bags\nMilk 2 gallons\n3 lb sweet potatoes\n2 Apples\n2% Milk\niPhone 16\n1 Rice bag")), [
    ["Grapes", "5", "bags"],
    ["Milk", "2", "gallons"],
    ["sweet potatoes", "3", "lb"],
    ["Apples", "2", ""],
    ["2% Milk", "", ""],
    ["iPhone 16", "", ""],
    ["Rice", "1", "bag"],
  ]);
  for (const text of ["grapes 5 bags milk 2 gallons", "5 bags grapes 2 gallons milk"]) {
    assert.deepEqual(textTriples(parseText(text)), [
      ["grapes", "5", "bags"],
      ["milk", "2", "gallons"],
    ]);
  }
  assert.deepEqual(textTriples(parseText("Chocolate 85 percent")), [["Chocolate 85 percent", "", ""]]);
});

test("explicit text settings support custom order, item separators and name-only mode", () => {
  assert.deepEqual(textTriples(parseText("Grapes 5; Milk 2 crates", { order: "name-first", separator: "semicolon" })), [
    ["Grapes", "5", ""],
    ["Milk", "2", "crates"],
  ]);
  assert.deepEqual(textTriples(parseText("2 Apples bags, 3 Milk cartons", { order: "quantity-name", separator: "comma" })), [
    ["Apples", "2", "bags"],
    ["Milk", "3", "cartons"],
  ]);
  assert.deepEqual(textTriples(parseText("2 Apples\niPhone 16", { order: "name-only" })), [
    ["2 Apples", "", ""],
    ["iPhone 16", "", ""],
  ]);
  assert.deepEqual(
    parseText('Milk; "Apples; red"; Bread\nRice', { separator: "semicolon" }).map((row) => row.name),
    ["Milk", "Apples; red", "Bread", "Rice"],
  );
});

test("headerless tables suggest columns by their values and retain the first item", () => {
  const table = parseTable("Grapes | 5 | bags\nMilk | 2 | gallons", { delimiter: "|", hasHeader: false });
  assert.deepEqual(table.headers, ["Column 1", "Column 2", "Column 3"]);
  assert.deepEqual(suggestTableMapping(table, "list"), { name: 0, quantity: 1, unit: 2 });
  const reordered = parseTable("5|bags|Grapes\n2|gallons|Milk", { hasHeader: false });
  assert.deepEqual(suggestTableMapping(reordered, "list"), { name: 2, quantity: 0, unit: 1 });
  assert.deepEqual(textTriples(tableDrafts(reordered, suggestTableMapping(reordered, "list"), "list")), [
    ["Grapes", "5", "bags"],
    ["Milk", "2", "gallons"],
  ]);
  const uneven = parseTable("Rice|2\nMilk|1|gallons", { delimiter: "|", hasHeader: false });
  assert.deepEqual(uneven.rows, [
    ["Rice", "2", ""],
    ["Milk", "1", "gallons"],
  ]);
  assert.throws(() => tableDrafts(table, { name: 0, unit: 0 }, "list"), /only one field/);
});

test("automatic input detection distinguishes common table and plain-text layouts", () => {
  assert.deepEqual(detectTableInput("quantity;name;unit\n5;Grapes;bags", "list"), { hasHeader: true });
  assert.deepEqual(detectTableInput("5\tbags\tGrapes\n2\tgallons\tMilk", "list"), { hasHeader: false });
  assert.deepEqual(detectTableInput("Grapes,5,bags\nMilk,2,gallons", "list"), { hasHeader: false });
  assert.equal(detectTableInput("grapes 5 bags milk 2 gallons", "list"), null);
  assert.equal(detectTableInput("Grapes, Milk, Bread", "list"), null);
  assert.equal(detectTableInput("Item, Milk, Bread", "list"), null);
});

test("text exports support custom order and separators with optional quantity and unit", () => {
  const items = [listItem("Grapes", { quantity: 5, unit: "bags" }), listItem("Milk", { quantity: 2, unit: "gallons" })];
  const custom = { ...defaultTextExport, order: "name-first", separator: "semicolon" };
  assert.equal(exportItems("list", items, [], "text"), "5 bags Grapes\n2 gallons Milk");
  assert.equal(exportItems("list", items, [], "text", { text: custom }), "Grapes 5 bags; Milk 2 gallons");
  assert.equal(exportItems("list", items, [], "text", { text: { ...custom, includeQuantity: false, includeUnit: false } }), "Grapes; Milk");
  assert.equal(exportItems("list", items, [], "text", { text: { ...custom, order: "quantity-name", includeUnit: false } }), "5 Grapes; 2 Milk");
  const result = exportItems("list", [listItem("Apples, red"), listItem("Milk")], [], "text", { text: { ...custom, separator: "comma" } });
  assert.deepEqual(
    parseText(result, { order: "name-only", separator: "comma" }).map((row) => row.name),
    ["Apples, red", "Milk"],
  );
});

test("reordered, partial exports work with all supported table separators", () => {
  const items = [
    listItem("=1+1", { quantity: 0, unit: "boxes", notes: "quotes; | , \t inside", checked: true }),
    listItem("Milk", { quantity: 1, unit: "gallon" }),
  ];
  for (const delimiter of [",", "\t", ";", "|"]) {
    const fields = ["quantity", "status", "name", "notes"];
    const output = exportItems("list", items, [], "csv", { table: { delimiter, fields } });
    const table = parseTable(output);
    assert.deepEqual(table.headers, fields);
    const mapped = tableDrafts(table, suggestTableMapping(table, "list"), "list").map((draft) => validateDraft(draft, "list"));
    assert.deepEqual(
      mapped,
      items.map(({ id, ...item }) => ({ ...item, unit: null })),
    );
  }
  assert.deepEqual(defaultTableExport("inventory").fields, ["name", "quantity", "unit", "notes", "threshold", "folder"]);
  const output = exportItems("list", items, [], "csv", { table: { delimiter: ",", fields: ["quantity", "quantity", "folder"] } });
  assert.deepEqual(parseTable(output).headers, ["name", "quantity"]);
  assert.equal(exportFileType("csv", "\t").extension, ".tsv");
  assert.equal(exportFileType("csv", "|").extension, ".txt");
  assert.equal(exportFileType("csv", ";").extension, ".csv");
  assert.equal(exportFileType("text", ",").extension, ".txt");
});

test("explicit new lines override continuous splitting and literal quotes are preserved", () => {
  const input = "grapes 5 bags milk 2 gallons";
  assert.equal(parseText(input, { separator: "lines" }).length, 1);
  assert.deepEqual(
    parseText('"Apple" juice\nBread', { order: "name-only" }).map((row) => row.name),
    ['"Apple" juice', "Bread"],
  );
});

test("CSV and TSV filenames do not imply a header", () => {
  for (const [filename, text] of [
    ["list.CSV", "Milk,1\nTea,2"],
    ["list.tsv", "Milk\t1\nTea\t2"],
    ["list.csv", "Milk\nTea"],
  ]) {
    const detected = detectTableInput(text, "list", filename);
    assert.deepEqual(detected, { hasHeader: false });
    const table = parseTable(text, detected);
    assert.deepEqual(
      tableDrafts(table, suggestTableMapping(table, "list"), "list").map((row) => row.name),
      ["Milk", "Tea"],
    );
  }
  assert.deepEqual(detectTableInput("name,quantity\nMilk,1", "list", "list.csv"), { hasHeader: true });
});

test("preview recomputes duplicates after an edit", () => {
  const rows = prepareRows(parseText("Tea\nMilk\n milk"), ["tea"]);
  assert.deepEqual(
    rows.map((row) => row.included),
    [false, true, false],
  );
  assert.deepEqual([...duplicateRowIds(rows, ["tea"])], [0, 1, 2]);
  rows[2].draft.name = "Bread";
  assert.deepEqual([...duplicateRowIds(rows, ["tea"])], [0]);
});

test("numbers and checkbox markers keep decimal quantities and checked status", () => {
  const rows = parseText("1. ☐ 2.5 lb Potatoes\n2) ✓ Milk\n☑ Bread\n2% Yogurt");
  assert.deepEqual(
    rows.map((row) => row.name),
    ["Potatoes", "Milk", "Bread", "2% Yogurt"],
  );
  assert.equal(rows[0].quantity, "2.5");
  assert.deepEqual(
    rows.map((row) => row.status),
    ["", "checked", "checked", ""],
  );
});

test("export names are portable and keep a single extension", () => {
  assert.equal(exportFileName("Kitchen/Freezer.csv", ".tsv"), "Kitchen_Freezer.tsv");
  assert.equal(exportFileName("CON", ".txt"), "_CON.txt");
  assert.equal(exportFileName("...", ".txt"), "OnHand.txt");
  assert.ok(byteLength(exportFileName("🍎".repeat(100), ".csv")) < 256);
});

test("import errors explain how to fix unsupported files", () => {
  assert.throws(() => validateImportFile("list.XLSX", 450), /CSV or TSV/);
  assert.throws(() => validateImportFile("list.txt", 0), /empty/);
  assert.throws(() => validateImportFile("list.csv", 256 * 1024 + 1), /256/);
  assert.throws(() => validateImportText("a\0b"), /UTF-8/);
  assert.equal(validateImportText("\uFEFFCrème brûlée"), "Crème brûlée");
});
