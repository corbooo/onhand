import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import SectionHeading from "@/components/ui/SectionHeading";
import type { Item } from "@/features/items/types";
import { formatQuantity } from "@/features/items/utils";
import { CloseIcon, ForwardIcon, SearchIcon } from "@/icons";
import { createThemedStyles, useTheme } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SearchEntry = { item: Item; context?: string; action?: { label: string; disabled: boolean; onPress: () => void } };
type ResourceSearchProps = { header: ReactNode; entries: SearchEntry[]; onSelect: (id: string) => void; onAdd?: (name: string) => void };

export default function ResourceSearch({ header, entries, onSelect, onAdd }: ResourceSearchProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState("");

  const name = query.trim();
  const terms = name.toLowerCase().split(/\s+/).filter(Boolean);
  const results = entries.filter(({ item, context }) => {
    const searchable = [item.name, item.notes, item.unit, context].filter(Boolean).join(" ").toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });

  function clearSearch() {
    setQuery("");
    inputRef.current?.focus();
  }

  return (
    <View style={sharedStyles.flexOne}>
      {header}

      <View style={styles.searchField}>
        <SearchIcon width={24} height={24} color={colors.secondary} />
        <TextInput
          ref={inputRef}
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search items..."
          placeholderTextColor={colors.muted}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onSubmitEditing={Keyboard.dismiss}
        />
        {query.length > 0 ? (
          <Pressable style={sharedStyles.iconTarget} onPress={clearSearch}>
            <CloseIcon width={20} height={20} color={colors.muted} />
          </Pressable>
        ) : (
          <View style={sharedStyles.iconTarget} />
        )}
      </View>

      <View style={styles.resultsHeading}>
        <SectionHeading title={terms.length ? "Search results" : "All items"} count={results.length} />
      </View>

      <ScrollView
        style={sharedStyles.flexOne}
        contentContainerStyle={styles.results}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {results.length === 0 ? (
          <View style={styles.empty}>
            <SearchIcon width={36} height={36} color={colors.muted} />

            <Text style={sharedStyles.itemTitle}>{name ? "No matching items" : "No items yet"}</Text>

            {name && onAdd ? (
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  onAdd(name);
                }}
                style={({ pressed }) => [sharedStyles.center, { minHeight: 48, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[sharedStyles.actionText, sharedStyles.centeredText]} numberOfLines={2}>
                  Add “{name}”
                </Text>
              </Pressable>
            ) : name ? (
              <Text style={styles.emptyHint}>Try a different name or search term.</Text>
            ) : null}
          </View>
        ) : (
          <View style={[sharedStyles.itemGroup, sharedStyles.outline]}>
            {results.map(({ item, context, action }, index) => {
              const quantity = formatQuantity(item.quantity, item.unit);
              const shortcut = name ? action : undefined;

              const caption = [context, shortcut && quantity].filter(Boolean).join(" · ");

              return (
                <View key={item.id} style={[sharedStyles.rowSmall, index > 0 && sharedStyles.itemDivider]}>
                  <Pressable
                    onPress={() => {
                      Keyboard.dismiss();
                      onSelect(item.id);
                    }}
                    style={({ pressed }) => [styles.result, sharedStyles.flexOne, pressed && styles.pressed]}
                  >
                    <View style={sharedStyles.itemDetails}>
                      <Text style={sharedStyles.itemTitle}>{item.name}</Text>

                      {!!caption && <Text style={sharedStyles.caption}>{caption}</Text>}

                      {!!item.notes && (
                        <Text style={sharedStyles.caption} numberOfLines={2}>
                          {item.notes}
                        </Text>
                      )}
                    </View>

                    {!shortcut && !!quantity && <Text style={styles.quantity}>{quantity}</Text>}

                    <ForwardIcon width={16} height={16} color={colors.muted} />
                  </Pressable>

                  {shortcut && (
                    <Pressable
                      disabled={shortcut.disabled}
                      onPress={() => {
                        Keyboard.dismiss();
                        shortcut.onPress();
                      }}
                      style={({ pressed }) => [styles.shortcut, pressed && styles.pressed, shortcut.disabled && sharedStyles.disabled]}
                    >
                      <Text style={sharedStyles.actionText}>{shortcut.label}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    searchField: {
      ...sharedStyles.rowSmall,
      ...sharedStyles.outline,
      backgroundColor: colors.surface,
      borderColor: colors.spaceBorder,
      borderRadius: radius.lg,
      paddingLeft: spacing.md,
    },
    input: { ...sharedStyles.input, flex: 1, minWidth: 0, borderWidth: 0, paddingHorizontal: 0, backgroundColor: "transparent" },
    resultsHeading: { marginVertical: spacing.md },
    results: { paddingBottom: spacing.md },
    result: { ...sharedStyles.rowSmall, paddingVertical: spacing.md, minHeight: 60 },
    shortcut: { minHeight: 48, maxWidth: "38%", justifyContent: "center", paddingHorizontal: spacing.sm },
    quantity: { ...sharedStyles.subtitle, maxWidth: "35%", textAlign: "right" },
    pressed: { opacity: 0.65 },
    empty: { ...sharedStyles.center, gap: spacing.sm, paddingVertical: spacing.lg },
    emptyHint: { ...sharedStyles.paragraph, textAlign: "center" },
  }),
);
