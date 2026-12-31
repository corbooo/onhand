import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import FormInput from "@/components/ui/FormInput";
import { useTheme } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

import ExchangeChoices from "./ExchangeChoices";
import { delimiters, itemSeparators, MAX_SOURCE_BYTES, textOrders, type DelimiterChoice, type TextOrder, type TextSeparator } from "./format";
import type { PhotoSource } from "./photoImport";

export type ImportSource = "file" | "clipboard" | PhotoSource;

type ImportSettings = { format: "text" | "csv"; order: TextOrder; separator: TextSeparator; delimiter: DelimiterChoice; hasHeader: boolean };

export const defaultImportSettings: ImportSettings = { format: "text", order: "auto", separator: "auto", delimiter: "auto", hasHeader: true };

const sources = [
  { value: "file", label: "Choose file" },
  { value: "clipboard", label: "Paste text" },
  { value: "photo", label: "Choose photo" },
  { value: "camera", label: "Take photo" },
] as const;

type Props = {
  settings: ImportSettings;
  source: string;
  sourceName: string;
  pending: boolean;
  onChangeSettings: (settings: ImportSettings) => void;
  onChangeSource: (source: string) => void;
  onLoad: (source: ImportSource) => void;
  readingPhoto: boolean;
  recognitionDisabled: boolean;
};

export default function ImportSourceForm({
  settings,
  source,
  sourceName,
  pending,
  onChangeSettings,
  onChangeSource,
  onLoad,
  readingPhoto,
  recognitionDisabled,
}: Props) {
  const { sharedStyles } = useTheme();
  const [advanced, setAdvanced] = useState(settings.order !== "auto" || settings.separator !== "auto");
  const text = settings.format === "text";
  function update(changes: Partial<ImportSettings>) {
    onChangeSettings({ ...settings, ...changes });
  }

  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {sources.map(({ value, label }) => {
          const blocked = pending || (recognitionDisabled && (value === "camera" || value === "photo"));
          return (
            <Pressable
              key={value}
              disabled={blocked}
              onPress={() => onLoad(value)}
              style={[
                sharedStyles.outline,
                sharedStyles.center,
                { flexBasis: "45%", flexGrow: 1, minHeight: layout.touchTarget, borderRadius: radius.sm },
                blocked && sharedStyles.disabled,
              ]}
            >
              <Text style={sharedStyles.actionText}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={sharedStyles.caption}>TXT, CSV or TSV · up to 256 KiB. Export Excel or Sheets files as CSV first.</Text>
      <Text style={sharedStyles.caption}>
        {readingPhoto
          ? "Reading photo…"
          : recognitionDisabled
            ? "Connect to OnHand to import a photo."
            : "Photos go to OnHand for text recognition. Crop to one column and review the results before importing."}
      </Text>
      {!!sourceName && <Text style={sharedStyles.caption}>{sourceName}</Text>}
      <ExchangeChoices
        options={[
          { value: "text", label: "Plain text" },
          { value: "csv", label: "Table (CSV / TSV)" },
        ]}
        value={settings.format}
        disabled={pending}
        onChange={(format) => update({ format })}
      />
      <FormInput
        label={text ? "Items" : "Table data"}
        value={source}
        onChangeText={onChangeSource}
        multiline
        editable={!pending}
        maxLength={MAX_SOURCE_BYTES + 1}
        textAlignVertical="top"
        style={{ minHeight: 140, maxHeight: 240 }}
        placeholder={text ? "Grapes 5 bags\n2 gallons Milk\nBread" : "Name,Quantity,Unit\nApples,5,count"}
      />
      {text ? (
        <>
          <View style={sharedStyles.rowBetween}>
            <Text style={[sharedStyles.caption, { flex: 1 }]}>
              {settings.order === "auto" && settings.separator === "auto" ? "Automatically detect format" : "Custom text format"}
            </Text>
            <Pressable disabled={pending} onPress={() => setAdvanced(!advanced)}>
              <Text style={sharedStyles.actionText}>{advanced ? "Hide options" : "Customize format"}</Text>
            </Pressable>
          </View>
          {advanced && (
            <View style={{ gap: spacing.md }}>
              <ExchangeChoices
                label="Field order"
                options={textOrders}
                value={settings.order}
                disabled={pending}
                onChange={(order) => update({ order })}
              />
              <ExchangeChoices
                label="Separate items with"
                options={[{ value: "auto", label: "Auto detect" }, ...itemSeparators]}
                value={settings.separator}
                disabled={pending}
                onChange={(separator) => update({ separator })}
              />
              <Text style={sharedStyles.caption}>
                Check the preview if the arrangement is unclear. For unusual units or exact columns, choose Table.
              </Text>
            </View>
          )}
        </>
      ) : (
        <>
          <ExchangeChoices
            label="Field separator"
            options={[{ value: "auto", label: "Auto detect" }, ...delimiters]}
            value={settings.delimiter}
            disabled={pending}
            onChange={(delimiter) => update({ delimiter })}
          />
          <ExchangeChoices
            label="First row"
            options={[
              { value: true, label: "Column names" },
              { value: false, label: "First item" },
            ]}
            value={settings.hasHeader}
            disabled={pending}
            onChange={(hasHeader) => update({ hasHeader })}
          />
          <Text style={sharedStyles.caption}>Use First item when your file has no header. You'll match each field on the next screen.</Text>
        </>
      )}
      <Text style={sharedStyles.caption}>Up to 200 items per import.</Text>
    </>
  );
}
