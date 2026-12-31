import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import Dialog from "@/components/dialogs/Dialog";
import type { InventoryFolder, InventoryItemInput } from "@/features/inventories/types";
import { shouldReconcileMutation } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

import {
  buildImport,
  detectTableInput,
  duplicateRowIds,
  importFields,
  listStatus,
  parseTable,
  parseText,
  prepareRows,
  suggestTableMapping,
  tableDrafts,
  type ColumnMapping,
  type Field,
  type ImportDraft,
  type ImportRow,
  type ListImportItem,
} from "./format";
import ImportColumnForm from "./ImportColumnForm";
import ImportRowEditor from "./ImportRowEditor";
import ImportSourceForm, { defaultImportSettings, type ImportSource } from "./ImportSourceForm";
import { importPhoto } from "./photoImport";
import { pickImportFile } from "./pickImportFile";

type Props = { existingNames: string[]; disabled: boolean; onClose: () => void } & (
  | { resourceType: "list"; onImport: (items: ListImportItem[]) => Promise<void> }
  | { resourceType: "inventory"; folders: InventoryFolder[]; onImport: (items: InventoryItemInput[]) => Promise<void> }
);

type Stage = "source" | "columns" | "preview";

export default function ImportDialog(props: Props) {
  const { resourceType, existingNames, disabled, onClose } = props;
  const folders = props.resourceType === "inventory" ? props.folders : [];
  const { sharedStyles } = useTheme();

  const [stage, setStage] = useState<Stage>("source");
  const [settings, setSettings] = useState(defaultImportSettings);
  const [source, setSource] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [table, setTable] = useState<ReturnType<typeof parseTable> | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [operation, setOperation] = useState<ImportSource | "import" | null>(null);
  const [mustRefresh, setMustRefresh] = useState(false);
  const running = useRef(false);

  const pending = operation !== null;
  const preview = buildImport(rows, resourceType, folders);
  const included = rows.filter((row) => row.included).length;
  const invalid = Object.keys(preview.errors).length;
  const duplicates = duplicateRowIds(rows, existingNames);

  function replaceSource(text: string, filename = "", detect = false) {
    setSource(text);
    setSourceName(filename);
    setError(null);
    if (!filename && !detect) return;

    const tableInput = detectTableInput(text, resourceType, filename);
    if (tableInput) {
      setSettings({ ...defaultImportSettings, format: "csv", hasHeader: tableInput.hasHeader });
    } else if (filename) {
      setSettings(defaultImportSettings);
    }
  }

  async function loadSource(kind: ImportSource) {
    const isPhoto = kind === "photo" || kind === "camera";
    if (running.current || (isPhoto && disabled)) return;
    running.current = true;
    setOperation(kind);
    setError(null);

    try {
      if (isPhoto) {
        const photo = await importPhoto(kind);
        if (photo) replaceSource(photo.text, photo.name, true);
      } else if (kind === "file") {
        const file = await pickImportFile();
        if (file) replaceSource(file.text, file.name);
      } else {
        const text = await Clipboard.getStringAsync();
        if (!text.trim()) throw new Error("The clipboard is empty. Copy a list first.");
        replaceSource(text, "Clipboard", true);
      }
    } catch (error) {
      setError(getErrorMessage(error, "Could not read the data."));
    } finally {
      running.current = false;
      setOperation(null);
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
        if (settings.format === "text") showPreview(parseText(source, { order: settings.order, separator: settings.separator }));
        else {
          const parsed = parseTable(source, { delimiter: settings.delimiter, hasHeader: settings.hasHeader });
          setTable(parsed);
          setMapping(suggestTableMapping(parsed, resourceType));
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
    setStage(stage === "preview" && settings.format === "csv" ? "columns" : "source");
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
    setOperation("import");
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
      setOperation(null);
    }
  }

  return (
    <Dialog
      visible
      form
      title={stage === "source" ? "Import items" : stage === "columns" ? "Match fields" : "Review import"}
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
      confirmLabel={
        stage === "source" && settings.format === "csv"
          ? "Match columns"
          : stage === "preview"
            ? `Import ${included} ${included === 1 ? "item" : "items"}`
            : "Preview"
      }
      confirmDisabled={
        stage === "source" ? !source.trim() : stage === "columns" ? mapping.name === undefined : included === 0 || invalid > 0 || !!preview.message
      }
      onConfirm={stage === "preview" ? () => void confirm() : next}
      onClose={onClose}
    >
      {stage === "source" && (
        <ImportSourceForm
          settings={settings}
          source={source}
          sourceName={sourceName}
          pending={pending}
          onChangeSettings={(value) => {
            setSettings(value);
            setError(null);
          }}
          onChangeSource={(value) => replaceSource(value, "", !source.trim())}
          readingPhoto={operation === "photo" || operation === "camera"}
          onLoad={(kind) => void loadSource(kind)}
          recognitionDisabled={disabled}
        />
      )}

      {stage === "columns" && table && (
        <ImportColumnForm table={table} resourceType={resourceType} mapping={mapping} disabled={pending} onAssign={assign} />
      )}

      {stage === "preview" && (
        <>
          <Text style={sharedStyles.subtitle}>
            {included} of {rows.length} items selected. Tap an item to edit its details. Existing items are kept.
          </Text>
          {duplicates.size > 0 && (
            <Text style={sharedStyles.caption}>Possible duplicates are skipped initially. You may include them individually.</Text>
          )}
          {invalid > 0 && (
            <Text style={sharedStyles.errorText}>
              {invalid} selected {invalid === 1 ? "item needs" : "items need"} correction.
            </Text>
          )}
          {rows.map((row) => {
            const duplicate = duplicates.has(row.id);
            const open = editing === row.id;
            const { quantity, unit, status, folder } = row.draft;
            const section = resourceType === "list" && status ? listStatus(status) : null;
            return (
              <View key={row.id} style={[sharedStyles.outlinedCard, { gap: spacing.sm, opacity: row.included || open ? 1 : 0.72 }]}>
                <View style={sharedStyles.rowBetween}>
                  <Pressable style={{ flex: 1 }} onPress={() => setEditing(open ? null : row.id)} disabled={pending || mustRefresh}>
                    <Text style={sharedStyles.itemTitle}>{row.draft.name.trim() || "Unnamed item"}</Text>
                    <Text style={sharedStyles.caption}>
                      {[[quantity, unit].filter(Boolean).join(" "), section, folder, duplicate ? "Possible duplicate" : ""]
                        .filter(Boolean)
                        .join(" · ") || "Tap to edit"}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => toggleRow(row.id)} disabled={pending || mustRefresh}>
                    <Text style={sharedStyles.actionText}>{row.included ? "Skip" : "Include"}</Text>
                  </Pressable>
                </View>
                {!!preview.errors[row.id] && <Text style={sharedStyles.errorText}>{preview.errors[row.id]}</Text>}
                {open && (
                  <ImportRowEditor
                    row={row}
                    resourceType={resourceType}
                    folders={folders}
                    pending={pending || mustRefresh}
                    onChange={(field, value) => updateRow(row.id, field, value)}
                    onDone={() => setEditing(null)}
                  />
                )}
              </View>
            );
          })}
        </>
      )}
    </Dialog>
  );
}
