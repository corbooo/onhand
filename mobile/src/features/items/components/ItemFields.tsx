import type { ReactNode } from "react";
import { View } from "react-native";

import CollapsibleSection from "@/components/ui/CollapsibleSection";
import FormInput from "@/components/ui/FormInput";
import ItemNameField from "@/features/items/components/ItemNameField";
import type { ItemDraft, ItemSuggestionScope } from "@/features/items/types";
import { useTheme } from "@/theme/styles";

type ItemFieldsProps<T extends ItemDraft> = {
  draft: T;
  editable: boolean;
  onChange: (draft: T) => void;
  defaultExpanded?: boolean;
  children?: ReactNode;
  suggestionScope?: ItemSuggestionScope;
};

export default function ItemFields<T extends ItemDraft>({
  draft,
  editable,
  onChange,
  defaultExpanded = false,
  children,
  suggestionScope,
}: ItemFieldsProps<T>) {
  const { colors, sharedStyles } = useTheme();

  function updateField(key: keyof ItemDraft, value: string) {
    onChange({ ...draft, [key]: value });
  }

  return (
    <>
      <ItemNameField
        name={draft.name}
        catalogId={draft.catalogId}
        scope={suggestionScope}
        editable={editable}
        onChange={(name, catalogId) => onChange({ ...draft, name, catalogId })}
      />

      <CollapsibleSection
        title={children ? "Quantity, notes & low stock" : "Quantity, unit & notes"}
        defaultExpanded={defaultExpanded || !!(draft.quantity || draft.unit || draft.notes)}
        accentColor={colors.secondary}
      >
        <View style={sharedStyles.rowSmall}>
          <View style={sharedStyles.itemDetails}>
            <FormInput
              label="Quantity"
              value={draft.quantity}
              placeholder="e.g. 2"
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
              placeholder="e.g. lb, bags"
              onChangeText={(value) => updateField("unit", value)}
              maxLength={50}
              editable={editable}
            />
          </View>
        </View>

        <FormInput
          label="Notes"
          placeholder="Brand, size or other preferences"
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
