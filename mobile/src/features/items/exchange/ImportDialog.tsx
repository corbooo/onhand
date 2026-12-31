import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import Dialog from "@/components/dialogs/Dialog";
import FormInput from "@/components/ui/FormInput";

import { shouldReconcileMutation } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";

import type { InventoryFolder, InventoryItemInput } from "@/features/inventories/types";

import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

import { pickImportPhoto, releaseImportPhoto, recognizeImportPhoto, type ImportPhoto } from "./photoImport";

import {
  buildImport,
  fieldLabels,
  importFields,
  detectTableInput,
  parseTable,
  parseText,
  possibleDuplicate,
  prepareRows,
  suggestTableMapping,
  tableDrafts,
  type ColumnMapping,
  type Field,
  type ImportDraft,
  type ImportRow,
  type ListImportItem,
} from "./format";
import { pickImportFile } from "./files";
import { ExchangeChoice } from "./ExchangeChoices";
import ImportSourceForm, { defaultImportSettings } from "./ImportSourceForm";
import ImportColumnForm from "./ImportColumnForm";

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
  const [settings, setSettings] = useState(defaultImportSettings);
  const [source, setSource] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [photo, setPhoto] = useState<ImportPhoto | null>(null);
  useEffect(() => {
    if (!photo) return;
    return () => releaseImportPhoto(photo);
  }, [photo]);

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
    setPhoto(null);
    setSourceName(filename);
    setError(null);
    if (!filename && !detect) return;

    const detected = detectTableInput(text, resourceType);
    const spreadsheetFile = /\.(csv|tsv)$/i.test(filename);
    if (detected || spreadsheetFile) {
      setSettings((current) => ({ ...current, format: "csv", delimiter: "auto", hasHeader: detected?.hasHeader ?? true }));
    } else if (filename) {
      setSettings((current) => ({ ...current, format: "text" }));
    }
  }

  async function loadSource(kind: "file" | "clipboard" | "photo") {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError(null);

    try {
      if (kind === "photo") {
        const selected = await pickImportPhoto();
        if (selected) {
          setPhoto(selected);
          setSource("");
          setSourceName("");
          setSettings(defaultImportSettings);
        }
      } else if (kind === "file") {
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

  async function readPhoto() {
    if (!photo || disabled || running.current) return;

    running.current = true;
    setPending(true);
    setError(null);

    try {
      setSource(await recognizeImportPhoto(photo));
      setSettings(defaultImportSettings);
    } catch (error) {
      setError(getErrorMessage(error, "Could not recognize text in the photo"));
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
    return <ExchangeChoice key={label} label={label} selected={selected} disabled={pending} onPress={onPress} />;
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
      confirmLabel={stage === "source" && settings.format === "csv" ? "Match columns" : stage === "preview" ? `Import ${included} items` : "Preview"}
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
          onChangeSource={(value) => {
            if (photo) {
              setSource(value);
              setError(null);
            } else {
              replaceSource(value, "", !source.trim());
            }
          }}
          photo={photo}
          onPaste={() => void loadSource("clipboard")}
          onPick={() => void loadSource("file")}
          onPickPhoto={() => void loadSource("photo")}
          onReadPhoto={() => void readPhoto()}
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
