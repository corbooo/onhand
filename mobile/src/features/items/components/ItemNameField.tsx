import { Pressable, ScrollView, Text, View } from "react-native";

import FormInput from "@/components/ui/FormInput";

import { useItemSuggestions } from "@/features/items/hooks/useItemSuggestions";
import type { ItemSuggestionScope } from "@/features/items/types";

import { LinkIcon } from "@/icons";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ItemNameFieldProps = {
  name: string;
  catalogId?: string;
  scope?: ItemSuggestionScope;
  editable: boolean;
  onChange: (name: string, catalogId?: string) => void;
};

export default function ItemNameField({ name, catalogId, scope, editable, onChange }: ItemNameFieldProps) {
  const suggestions = useItemSuggestions(scope, name, editable && !catalogId);

  return (
    <>
      <FormInput
        label="Item name"
        value={name}
        onChangeText={(value) => onChange(value)}
        editable={editable}
        autoFocus
      />

      {catalogId && (
        <View style={sharedStyles.rowBetween}>
          <Text style={sharedStyles.caption}>Linked item selected</Text>
          <Pressable disabled={!editable} onPress={() => onChange(name)}>
            <Text style={sharedStyles.actionText}>Use as new</Text>
          </Pressable>
        </View>
      )}

      {suggestions.length > 0 && editable && !catalogId && (
        <View style={sharedStyles.section}>
          <Text style={sharedStyles.caption}>From linked resources</Text>

          <ScrollView style={{ maxHeight: 160 }} keyboardShouldPersistTaps="handled">
            {suggestions.map((item) => (
              <Pressable
                key={item.catalog_id}
                style={[sharedStyles.rowSmall, sharedStyles.button]}
                onPress={() => onChange(item.name, item.catalog_id)}
              >
                <LinkIcon width={18} height={18} color={colors.secondary} />
                <Text style={[sharedStyles.itemTitle, sharedStyles.flexOne]}>{item.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}
