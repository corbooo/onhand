import { Pressable, Text, View } from "react-native";

import FormInput from "@/components/ui/FormInput";
import type { InventoryFolder } from "@/features/inventories/types";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";
import type { ResourceType } from "@/types/resources";

import { ExchangeChoice } from "./ExchangeChoices";
import { fieldLabels, listStatus, normalizeName, type Field, type ImportRow } from "./format";

type Props = {
  row: ImportRow;
  resourceType: ResourceType;
  folders: InventoryFolder[];
  pending: boolean;
  onChange: (field: Field, value: string) => void;
  onDone: () => void;
};

export default function ImportRowEditor({ row, resourceType, folders, pending, onChange, onDone }: Props) {
  const { sharedStyles } = useTheme();
  const selectedStatus = listStatus(row.draft.status);

  function choice(label: string, selected: boolean, onPress: () => void) {
    return <ExchangeChoice key={label} label={label} selected={selected} disabled={pending} onPress={onPress} />;
  }

  function draftField(field: Field) {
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
        onChangeText={(value) => onChange(field, value)}
      />
    );
  }

  return (
    <>
      {(["name", "quantity", "unit", "notes"] as Field[]).map((field) => draftField(field))}
      {resourceType === "list" ? (
        <View style={sharedStyles.formField}>
          <Text style={sharedStyles.subtitle}>Status</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {["Remaining", "Checked", "Saved for later"].map((status) => choice(status, selectedStatus === status, () => onChange("status", status)))}
          </View>
        </View>
      ) : (
        <>
          {draftField("threshold")}
          <Text style={sharedStyles.subtitle}>Folder {row.draft.folder ? `(${row.draft.folder})` : ""}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {choice("Inventory root", !row.draft.folder, () => onChange("folder", ""))}
            {folders.map((folder) => (
              <ExchangeChoice
                key={folder.id}
                label={folder.name}
                selected={normalizeName(row.draft.folder) === normalizeName(folder.name)}
                onPress={() => onChange("folder", folder.name)}
                disabled={pending}
              />
            ))}
          </View>
        </>
      )}
      <Pressable onPress={onDone} disabled={pending}>
        <Text style={sharedStyles.actionText}>Done editing</Text>
      </Pressable>
    </>
  );
}
