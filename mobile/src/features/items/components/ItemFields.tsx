import type { ReactNode } from "react";
import { View } from "react-native";

import CollapsibleSection from "@/components/ui/CollapsibleSection";
import FormInput from "@/components/ui/FormInput";

import type { ItemDraft } from "@/features/items/types";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ItemFieldsProps<T extends ItemDraft> = {
  draft: T;
  editable: boolean;
  onChange: (draft: T) => void;
  defaultExpanded?: boolean;
  children?: ReactNode;
};

export default function ItemFields<T extends ItemDraft>({
  draft,
  editable,
  onChange,
  defaultExpanded = false,
  children,
}: ItemFieldsProps<T>) {
  function updateField(key: keyof ItemDraft, value: string) {
    onChange({ ...draft, [key]: value });
  }

  return (
    <>
      <FormInput
        label="Item name"
        value={draft.name}
        onChangeText={(value) => updateField("name", value)}
        editable={editable}
        autoFocus
      />

      <CollapsibleSection
        title="Additional details"
        defaultExpanded={defaultExpanded || !!(draft.quantity || draft.unit || draft.notes)}
        accentColor={colors.secondary}
      >
        <View style={sharedStyles.rowSmall}>
          <View style={sharedStyles.itemDetails}>
            <FormInput
              label="Quantity"
              value={draft.quantity}
              onChangeText={(value) => updateField("quantity", value)}
              keyboardType="decimal-pad"
              maxLength={50}
              editable={editable}
            />
          </View>

          <View style={sharedStyles.itemDetails}>
            <FormInput
              label="Unit"
              value={draft.unit}
              onChangeText={(value) => updateField("unit", value)}
              maxLength={50}
              editable={editable}
            />
          </View>
        </View>

        <FormInput
          label="Notes"
          placeholder="Additional details"
          value={draft.notes}
          onChangeText={(value) => updateField("notes", value)}
          maxLength={500}
          multiline
          editable={editable}
        />

        {children}
      </CollapsibleSection>
    </>
  );
}
