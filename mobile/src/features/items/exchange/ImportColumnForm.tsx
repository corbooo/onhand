import { Text, View } from "react-native";

import { useTheme } from "@/theme/styles";
import type { ResourceType } from "@/types/resources";

import ExchangeChoices from "./ExchangeChoices";
import { fieldLabels, importFields, type ColumnMapping, type Field, type ImportTable } from "./format";

type Props = {
  table: ImportTable;
  resourceType: ResourceType;
  mapping: ColumnMapping;
  disabled: boolean;
  onAssign: (field: Field, index?: number) => void;
};

export default function ImportColumnForm({ table, resourceType, mapping, disabled, onAssign }: Props) {
  const { sharedStyles } = useTheme();
  const sample = table.rows[0] ?? [];
  const choices = [
    { value: -1, label: "None" },
    ...table.headers.map((header, index) => ({
      value: index,
      label: `${index + 1}. ${(table.hasHeader ? header : sample[index])?.replace(/\s+/g, " ").slice(0, 30) || "Empty"}`,
    })),
  ];

  return (
    <>
      <Text style={sharedStyles.subtitle}>Match each OnHand field with a column. Only Name is required.</Text>
      <View style={sharedStyles.outlinedCard}>
        <Text style={sharedStyles.caption}>First item</Text>
        {sample.map((value, index) => (
          <Text key={index} style={sharedStyles.subtitle} numberOfLines={1}>
            {table.headers[index] || `Column ${index + 1}`}: {value || "Empty"}
          </Text>
        ))}
      </View>
      {importFields(resourceType).map((field) => (
        <ExchangeChoices
          key={field}
          label={fieldLabels[field] + (field === "name" ? " (required)" : "")}
          options={choices}
          value={mapping[field] ?? -1}
          disabled={disabled}
          onChange={(index) => onAssign(field, index >= 0 ? index : undefined)}
        />
      ))}
      <Text style={sharedStyles.caption}>{table.rows.length} rows found.</Text>
    </>
  );
}
