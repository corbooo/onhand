import { Pressable, Text, View } from "react-native";

import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";
import type { ResourceType } from "@/types/resources";

import ExchangeChoices, { ExchangeChoice } from "./ExchangeChoices";
import {
  delimiters,
  fieldLabels,
  importFields,
  itemSeparators,
  type ExportFormat,
  type Field,
  type TableExportOptions,
  type TextExportOptions,
  type TextExportOrder,
} from "./format";

type Props = {
  resourceType: ResourceType;
  format: ExportFormat;
  textOptions: TextExportOptions;
  tableOptions: TableExportOptions;
  disabled: boolean;
  onChangeText: (options: TextExportOptions) => void;
  onChangeTable: (options: TableExportOptions) => void;
};

export default function ExportOptionsForm({ resourceType, format, textOptions, tableOptions, disabled, onChangeText, onChangeTable }: Props) {
  const { sharedStyles } = useTheme();

  if (format === "text") {
    return (
      <>
        <ExchangeChoices<TextExportOrder>
          label="Field order"
          options={[
            { value: "name-first", label: "Name, qty, unit" },
            { value: "quantity-first", label: "Qty, unit, name" },
            { value: "quantity-name", label: "Qty, name, unit" },
          ]}
          value={textOptions.order}
          disabled={disabled}
          onChange={(order) => onChangeText({ ...textOptions, order })}
        />
        <ExchangeChoices
          label="Separate items with"
          options={itemSeparators}
          value={textOptions.separator}
          disabled={disabled}
          onChange={(separator) => onChangeText({ ...textOptions, separator })}
        />
        <View style={sharedStyles.formField}>
          <Text style={sharedStyles.subtitle}>Include optional fields</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            <ExchangeChoice
              label="Quantity"
              selected={textOptions.includeQuantity}
              disabled={disabled}
              onPress={() => onChangeText({ ...textOptions, includeQuantity: !textOptions.includeQuantity })}
            />
            <ExchangeChoice
              label="Unit"
              selected={textOptions.includeUnit}
              disabled={disabled}
              onPress={() => onChangeText({ ...textOptions, includeUnit: !textOptions.includeUnit })}
            />
          </View>
        </View>
      </>
    );
  }

  function updateFields(fields: Field[]) {
    onChangeTable({ ...tableOptions, fields });
  }

  function move(index: number, offset: number) {
    const next = index + offset;
    if (next < 0 || next >= tableOptions.fields.length) return;
    const fields = [...tableOptions.fields];
    [fields[index], fields[next]] = [fields[next], fields[index]];
    updateFields(fields);
  }

  const available = importFields(resourceType).filter((field) => !tableOptions.fields.includes(field));

  return (
    <>
      <ExchangeChoices
        label="Field separator"
        options={delimiters}
        value={tableOptions.delimiter}
        disabled={disabled}
        onChange={(delimiter) => onChangeTable({ ...tableOptions, delimiter })}
      />
      <View style={sharedStyles.formField}>
        <Text style={sharedStyles.subtitle}>Columns (in export order)</Text>
        {tableOptions.fields.map((field, index) => (
          <View key={field} style={[sharedStyles.rowBetween, { gap: spacing.xs }]}>
            <Text style={[sharedStyles.itemTitle, { flex: 1 }]}>{fieldLabels[field]}</Text>
            <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
              <Pressable
                disabled={disabled || index === 0}
                hitSlop={4}
                onPress={() => move(index, -1)}
                style={(disabled || index === 0) && sharedStyles.disabled}
              >
                <Text style={sharedStyles.actionText}>↑</Text>
              </Pressable>
              <Pressable
                disabled={disabled || index === tableOptions.fields.length - 1}
                hitSlop={4}
                onPress={() => move(index, 1)}
                style={(disabled || index === tableOptions.fields.length - 1) && sharedStyles.disabled}
              >
                <Text style={sharedStyles.actionText}>↓</Text>
              </Pressable>
              {field !== "name" && (
                <Pressable disabled={disabled} onPress={() => updateFields(tableOptions.fields.filter((value) => value !== field))}>
                  <Text style={sharedStyles.actionText}>Remove</Text>
                </Pressable>
              )}
            </View>
          </View>
        ))}
        {available.length > 0 && (
          <>
            <Text style={sharedStyles.caption}>Add columns</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {available.map((field) => (
                <ExchangeChoice
                  key={field}
                  label={`+ ${fieldLabels[field]}`}
                  selected={false}
                  disabled={disabled}
                  onPress={() => updateFields([...tableOptions.fields, field])}
                />
              ))}
            </View>
          </>
        )}
        <Text style={sharedStyles.caption}>Name is required. The first row contains column names.</Text>
      </View>
    </>
  );
}
