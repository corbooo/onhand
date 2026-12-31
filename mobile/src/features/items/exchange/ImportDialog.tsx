import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import Dialog from "@/components/dialogs/Dialog";
import FormInput from "@/components/ui/FormInput";
import { shouldReconcileMutation } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

import type { InventoryFolder, InventoryItemInput } from "@/features/inventories/types";

import {
  buildImport,
  fieldLabels,
  importFields,
  looksLikeSpreadsheet,
  MAX_SOURCE_BYTES,
  parseTable,
  parseText,
  possibleDuplicate,
  prepareRows,
  suggestMapping,
  tableDrafts,
  type ColumnMapping,
  type Field,
  type ImportDraft,
  type ImportRow,
  type ListImportItem,
} from "./format";
import { pickImportFile } from "./files";

type Props = { existingNames: string[]; disabled: boolean; onClose: () => void } & (
  | { resourceType: "list"; onImport: (items: ListImportItem[]) => Promise<void> }
  | { resourceType: "inventory"; folders: InventoryFolder[]; onImport: (items: InventoryItemInput[]) => Promise<void> }
);

type Stage = "source" | "columns" | "preview";

export default function ImportDialog(props: Props) {
  const { resourceType, existingNames, disabled, onClose } = props;
  const folders = props.resourceType === "inventory" ? props.folders : [];
  const { colors, sharedStyles } = useTheme();

  const [stage, setStage] = useState<Stage>("source");
  const [format, setFormat] = useState<"text" | "csv">("text");
  const [source, setSource] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [table, setTable] = useState<ReturnType<typeof parseTable> | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [mustRefresh, setMustRefresh] = useState(false);
  const running = useRef(false);

  const preview = buildImport(rows, resourceType, folders);
  const included = rows.filter((row) => row.included).length;
  const invalid = Object.keys(preview.errors).length;
  const duplicateCount = rows.filter((row) => possibleDuplicate(row, rows, existingNames)).length;

  function replaceSource(text: string, filename = "", detect = false) {
    setSource(text);
    setSourceName(filename);
    setError(null);
    if (/\.(csv|tsv)$/i.test(filename) || (!filename && detect && (text.includes("\t") || looksLikeSpreadsheet(text, resourceType))))
      setFormat("csv");
    if (/\.txt$/i.test(filename)) setFormat("text");
  }

  async function loadSource(pick: boolean) {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError(null);
    try {
      if (pick) {
        const file = await pickImportFile();
        if (file) replaceSource(file.text, file.name);
      } else {
        replaceSource(await Clipboard.getStringAsync(), "", true);
      }
    } catch (error) {
      setError(getErrorMessage(error, "Could not read the data."));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  function showPreview(drafts: ImportDraft[]) {
    setRows(prepareRows(drafts, existingNames));
    setEditing(null);
    setStage("preview");
  }

  function next() {
    setError(null);
    try {
      if (stage === "source") {
        if (format === "text") showPreview(parseText(source));
        else {
          const parsed = parseTable(source);
          setTable(parsed);
          setMapping(suggestMapping(parsed.headers, resourceType));
          setStage("columns");
        }
      } else if (table) {
        showPreview(tableDrafts(table, mapping, resourceType));
      }
    } catch (error) {
      setError(getErrorMessage(error, "Could not read the items."));
    }
  }

  function goBack() {
    setError(null);
    setStage(stage === "preview" && format === "csv" ? "columns" : "source");
  }

  function assign(field: Field, index?: number) {
    setMapping((current) => {
      const updated = { ...current };
      for (const key of importFields(resourceType)) {
        if (updated[key] === index || key === field) delete updated[key];
      }
      if (index !== undefined) updated[field] = index;
      return updated;
    });
  }

  function updateRow(id: number, field: Field, value: string) {
    setError(null);
    setRows((current) => current.map((row) => (row.id === id ? { ...row, draft: { ...row.draft, [field]: value } } : row)));
  }

  function toggleRow(id: number) {
    setError(null);
    setRows((current) => current.map((row) => (row.id === id ? { ...row, included: !row.included } : row)));
  }

  async function confirm() {
    if (running.current || disabled || mustRefresh || invalid || preview.message || !preview.entries.length) return;
    running.current = true;
    setPending(true);
    setError(null);
    try {
      // The same resource type was used to validate every row.
      if (props.resourceType === "list") await props.onImport(preview.entries as ListImportItem[]);
      else await props.onImport(preview.entries as InventoryItemInput[]);
      onClose();
    } catch (error) {
      if (shouldReconcileMutation(error)) {
        setMustRefresh(true);
        setError(
          getErrorMessage(error, "The import could not be confirmed.") + " Close this preview and check your refreshed items before importing again.",
        );
      } else {
        setError(getErrorMessage(error, "Could not import items."));
      }
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  function choice(label: string, selected: boolean, onPress: () => void) {
    return (
      <Pressable
        key={label}
        disabled={pending}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={[
          sharedStyles.outline,
          { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: 8 },
          selected && { backgroundColor: colors.listSurface, borderColor: colors.primary },
        ]}
      >
        <Text style={selected ? sharedStyles.actionText : sharedStyles.subtitle}>{label}</Text>
      </Pressable>
    );
  }

  function draftField(row: ImportRow, field: Field) {
    const numeric = field === "quantity" || field === "threshold";
    return (
      <FormInput
        key={field}
        label={fieldLabels[field]}
        value={row.draft[field]}
        editable={!pending}
        keyboardType={numeric ? "decimal-pad" : "default"}
        multiline={field === "notes"}
        maxLength={field === "notes" ? 500 : field === "unit" ? 50 : 100}
        onChangeText={(value) => updateRow(row.id, field, value)}
      />
    );
  }

  return (
    <Dialog
      visible
      form
      title={stage === "source" ? "Import items" : stage === "columns" ? "Match spreadsheet columns" : "Review import"}
      titleAction={
        stage !== "source" && !mustRefresh ? (
          <Pressable disabled={pending} onPress={goBack}>
            <Text style={sharedStyles.actionText}>Back</Text>
          </Pressable>
        ) : undefined
      }
      busy={pending}
      disabled={stage === "preview" && (disabled || mustRefresh)}
      error={error ?? (stage === "preview" ? preview.message : null)}
      confirmLabel={stage === "source" && format === "csv" ? "Match columns" : stage === "preview" ? `Import ${included} items` : "Preview"}
      confirmDisabled={
        stage === "source" ? !source.trim() : stage === "columns" ? mapping.name === undefined : included === 0 || invalid > 0 || !!preview.message
      }
      onConfirm={stage === "preview" ? () => void confirm() : next}
      onClose={onClose}
    >
      {stage === "source" && (
        <>
          <Text style={sharedStyles.subtitle}>Paste a list or choose a text, CSV or TSV file. You'll review the items before adding them.</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {choice("Plain text", format === "text", () => setFormat("text"))}
            {choice("Spreadsheet", format === "csv", () => setFormat("csv"))}
          </View>
          <View style={sharedStyles.rowMedium}>
            <Pressable disabled={pending} onPress={() => void loadSource(false)}>
              <Text style={sharedStyles.actionText}>Paste clipboard</Text>
            </Pressable>
            <Pressable disabled={pending} onPress={() => void loadSource(true)}>
              <Text style={sharedStyles.actionText}>Choose file</Text>
            </Pressable>
          </View>
          {!!sourceName && <Text style={sharedStyles.caption}>{sourceName}</Text>}
          <FormInput
            label={format === "text" ? "Items" : "Spreadsheet data (first row contains column names)"}
            value={source}
            onChangeText={(value) => replaceSource(value, "", !source.trim())}
            multiline
            editable={!pending}
            maxLength={MAX_SOURCE_BYTES + 1}
            textAlignVertical="top"
            style={{ minHeight: 140, maxHeight: 240 }}
            placeholder={format === "text" ? "Apples\n2 lb Sweet potatoes\nMilk" : "Name,Quantity,Unit\nApples,5,count"}
          />
          <Text style={sharedStyles.caption}>Up to 200 items per import.</Text>
        </>
      )}

      {stage === "columns" && table && (
        <>
          <Text style={sharedStyles.subtitle}>Choose the spreadsheet column for each field. Only Name is required.</Text>
          {importFields(resourceType).map((field) => (
            <View key={field} style={sharedStyles.formField}>
              <Text style={sharedStyles.itemTitle}>{fieldLabels[field]}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {choice("None", mapping[field] === undefined, () => assign(field))}
                {table.headers.map((header, index) =>
                  choice(`${index + 1}. ${header || "Unnamed"}`, mapping[field] === index, () => assign(field, index)),
                )}
              </View>
            </View>
          ))}
          <Text style={sharedStyles.caption}>{table.rows.length} rows found.</Text>
        </>
      )}

      {stage === "preview" && (
        <>
          <Text style={sharedStyles.subtitle}>
            {included} of {rows.length} items selected. Tap an item to edit its details. Existing items are kept.
          </Text>
          {duplicateCount > 0 && (
            <Text style={sharedStyles.caption}>Possible duplicates are skipped initially. You may include them individually.</Text>
          )}
          {invalid > 0 && (
            <Text style={sharedStyles.errorText}>
              {invalid} selected {invalid === 1 ? "item needs" : "items need"} correction.
            </Text>
          )}
          {rows.map((row) => {
            const duplicate = possibleDuplicate(row, rows, existingNames);
            const open = editing === row.id;
            return (
              <View key={row.id} style={[sharedStyles.outlinedCard, { gap: spacing.sm, opacity: row.included || open ? 1 : 0.72 }]}>
                <View style={sharedStyles.rowBetween}>
                  <Pressable style={{ flex: 1 }} onPress={() => setEditing(open ? null : row.id)} disabled={pending || mustRefresh}>
                    <Text style={sharedStyles.itemTitle}>{row.draft.name.trim() || "Unnamed item"}</Text>
                    <Text style={sharedStyles.caption}>
                      {[row.draft.quantity, row.draft.unit, duplicate ? "Possible duplicate" : "", row.draft.folder].filter(Boolean).join(" · ") ||
                        "Tap to edit"}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => toggleRow(row.id)} disabled={pending || mustRefresh}>
                    <Text style={sharedStyles.actionText}>{row.included ? "Skip" : "Include"}</Text>
                  </Pressable>
                </View>
                {!!preview.errors[row.id] && <Text style={sharedStyles.errorText}>{preview.errors[row.id]}</Text>}
                {open && (
                  <>
                    {(["name", "quantity", "unit", "notes"] as Field[]).map((field) => draftField(row, field))}
                    {resourceType === "list" ? (
                      <View style={sharedStyles.formField}>
                        <Text style={sharedStyles.subtitle}>Status {row.draft.status ? `(${row.draft.status})` : ""}</Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                          {["Remaining", "Checked", "Saved for later"].map((status) =>
                            choice(status, (row.draft.status || "remaining").toLowerCase().replace(/_/g, " ") === status.toLowerCase(), () =>
                              updateRow(row.id, "status", status),
                            ),
                          )}
                        </View>
                      </View>
                    ) : (
                      <>
                        {draftField(row, "threshold")}
                        <Text style={sharedStyles.subtitle}>Folder {row.draft.folder ? `(${row.draft.folder})` : ""}</Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                          {choice("Inventory root", !row.draft.folder, () => updateRow(row.id, "folder", ""))}
                          {folders.map((folder) => (
                            <Pressable
                              key={folder.id}
                              onPress={() => updateRow(row.id, "folder", folder.name)}
                              disabled={pending}
                              style={[
                                sharedStyles.outline,
                                { padding: spacing.sm },
                                row.draft.folder === folder.name && { borderColor: colors.primary },
                              ]}
                            >
                              <Text style={sharedStyles.subtitle}>{folder.name}</Text>
                            </Pressable>
                          ))}
                        </View>
                      </>
                    )}
                    <Pressable onPress={() => setEditing(null)} disabled={pending}>
                      <Text style={sharedStyles.actionText}>Done editing</Text>
                    </Pressable>
                  </>
                )}
              </View>
            );
          })}
        </>
      )}
    </Dialog>
  );
}
