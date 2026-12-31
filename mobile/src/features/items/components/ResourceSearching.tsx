import { useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";

import { CloseIcon, ForwardIcon, SearchIcon } from "@/icons";
import FormInput from "@/components/ui/FormInput";
import SectionHeading from "@/components/ui/SectionHeading";

import type { Item } from "@/features/items/types";
import { formatQuantity } from "@/features/items/utils";

import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SearchEntry = { item: Item; context?: string };

type ResourceSearchProps = { entries: SearchEntry[]; onSelect: (id: string) => void };

export default function ResourceSearch({ entries, onSelect }: ResourceSearchProps) {
  const { colors, sharedStyles } = useTheme();
  const [query, setQuery] = useState("");

  const terms = query.trim().toLowerCase().split(/\s+/);

  const results = entries.filter(({ item, context }) => {
    const searchable = [item.name, item.notes, item.unit, context].filter(Boolean).join(" ").toLowerCase();

    return terms.every((term) => searchable.includes(term));
  });

  return (
    <View style={sharedStyles.resourceSection}>
      <View style={sharedStyles.rowSmall}>
        <SearchIcon width={24} height={24} color={colors.secondary} />

        <FormInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search items..."
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={Keyboard.dismiss}
          style={{ flex: 1 }}
        />

        {query.length > 0 && (
          <Pressable style={sharedStyles.iconTarget} onPress={() => setQuery("")}>
            <CloseIcon width={20} height={20} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <SectionHeading title={query.trim() ? "Search results" : "All items"} count={results.length} />

      {results.length === 0 ? (
        <Text style={sharedStyles.paragraph}>{query.trim() ? "No items match your search." : "There are no items to search."}</Text>
      ) : (
        <View style={sharedStyles.itemGroup}>
          {results.map(({ item, context }, index) => (
            <Pressable
              key={item.id}
              onPress={() => {
                Keyboard.dismiss();
                onSelect(item.id);
              }}
              style={[sharedStyles.rowSmall, { paddingVertical: spacing.md }, index > 0 && sharedStyles.itemDivider]}
            >
              <View style={sharedStyles.itemDetails}>
                <Text style={sharedStyles.itemTitle}>{item.name}</Text>

                {context && <Text style={sharedStyles.caption}>{context}</Text>}

                {item.notes && (
                  <Text style={sharedStyles.caption} numberOfLines={2}>
                    {item.notes}
                  </Text>
                )}
              </View>

              <Text style={[sharedStyles.subtitle, { maxWidth: "35%" }]}>{formatQuantity(item.quantity, item.unit)}</Text>

              <ForwardIcon width={16} height={16} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
