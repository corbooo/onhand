import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";

import FormInput from "@/components/ui/FormInput";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

import ExchangeChoices from "./ExchangeChoices";
import { delimiters, itemSeparators, MAX_SOURCE_BYTES, textOrders, type DelimiterChoice, type TextOrder, type TextSeparator } from "./format";

export type ImportSettings = { format: "text" | "csv"; order: TextOrder; separator: TextSeparator; delimiter: DelimiterChoice; hasHeader: boolean };

export const defaultImportSettings: ImportSettings = { format: "text", order: "auto", separator: "auto", delimiter: "auto", hasHeader: true };

type Props = {
  settings: ImportSettings;
  source: string;
  sourceName: string;
  pending: boolean;
  onChangeSettings: (settings: ImportSettings) => void;
  onChangeSource: (source: string) => void;
  onPaste: () => void;
  onPick: () => void;
  photo: { uri: string; name: string } | null;
  onPickPhoto: () => void;
  onReadPhoto: () => void;
  recognitionDisabled: boolean;
};

export default function ImportSourceForm({
  settings,
  source,
  sourceName,
  pending,
  onChangeSettings,
  onChangeSource,
  onPaste,
  onPick,
  photo,
  onPickPhoto,
  onReadPhoto,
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
      <Text style={sharedStyles.subtitle}>Paste a list or choose a text, CSV or TSV file. You'll review the items before adding them.</Text>
      <ExchangeChoices
        options={[
          { value: "text", label: "Plain text" },
          { value: "csv", label: "Separated fields" },
        ]}
        value={settings.format}
        disabled={pending}
        onChange={(format) => update({ format })}
      />
      <View style={[sharedStyles.rowMedium, { flexWrap: "wrap" }]}>
        <Pressable disabled={pending} onPress={onPaste}>
          <Text style={sharedStyles.actionText}>Paste clipboard</Text>
        </Pressable>
        <Pressable disabled={pending} onPress={onPick}>
          <Text style={sharedStyles.actionText}>Choose file</Text>
        </Pressable>
        <Pressable disabled={pending} onPress={onPickPhoto}>
          <Text style={sharedStyles.actionText}>Import photo</Text>
        </Pressable>
      </View>
      {photo && (
        <View>
          <Text style={sharedStyles.caption}>{photo.name}</Text>

          <Image source={{ uri: photo.uri }} style={{ width: "100%", height: 180 }} resizeMode="contain" />

          <Text style={sharedStyles.caption}>
            {recognitionDisabled
              ? "Photo recognition requires an available connection."
              : "Read text sends this photo to the server for recognition. You can edit the result before importing."}
          </Text>

          <Pressable
            disabled={pending || recognitionDisabled}
            onPress={onReadPhoto}
            style={(pending || recognitionDisabled) && sharedStyles.disabled}
          >
            <Text style={sharedStyles.actionText}>{pending ? "Please wait..." : source.trim() ? "Read text again" : "Read text"}</Text>
          </Pressable>
        </View>
      )}
      {!!sourceName && <Text style={sharedStyles.caption}>{sourceName}</Text>}
      <FormInput
        label={text ? "Items" : "Separated data"}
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
                Check the preview if the arrangement is unclear. For unusual units or exact columns, use Separated fields.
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
