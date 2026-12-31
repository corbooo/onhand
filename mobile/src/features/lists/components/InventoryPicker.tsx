import { useEffect, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import FormInput from "@/components/ui/FormInput";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import { formatQuantity } from "@/features/items/utils";
import { getLinkedInventoryItems, type LinkedInventoryItem } from "@/features/lists/api";
import { ForwardIcon } from "@/icons";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type Props = { listId: string; disabled: boolean; onSelect: (item: LinkedInventoryItem) => void };

export default function InventoryPicker({ listId, disabled, onSelect }: Props) {
  const { colors, sharedStyles } = useTheme();
  const [items, setItems] = useState<LinkedInventoryItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setItems(null);
    setFailed(false);
    getLinkedInventoryItems(listId)
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [listId, attempt]);

  if (failed) {
    return (
      <View style={sharedStyles.section}>
        <Text style={sharedStyles.errorText}>Couldn’t load inventory items.</Text>
        <Pressable style={sharedStyles.button} onPress={() => setAttempt((n) => n + 1)}>
          <Text style={sharedStyles.actionText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (!items) return <LoadingIndicator />;
  if (!items.length) return <Text style={sharedStyles.paragraph}>No items in the linked inventories yet.</Text>;

  const term = query.trim().toLowerCase();
  const results = items.filter((item) => [item.name, item.inventory_name, item.folder_name].join(" ").toLowerCase().includes(term));

  return (
    <>
      <FormInput placeholder="Search items, inventories or folders" autoCorrect={false} value={query} onChangeText={setQuery} />
      <FlatList
        style={{ maxHeight: 320, flexGrow: 0, flexShrink: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={results}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={sharedStyles.paragraph}>No matching items.</Text>}
        renderItem={({ item, index }) => {
          const stock = formatQuantity(item.quantity, item.unit);
          return (
            <Pressable
              accessibilityRole="button"
              disabled={disabled || item.already_listed}
              style={({ pressed }) => [
                sharedStyles.rowSmall,
                { paddingVertical: spacing.md },
                index > 0 && sharedStyles.itemDivider,
                (pressed || disabled || item.already_listed) && sharedStyles.disabled,
              ]}
              onPress={() => onSelect(item)}
            >
              <View style={sharedStyles.itemDetails}>
                <Text style={sharedStyles.itemTitle}>{item.name}</Text>
                <Text style={sharedStyles.caption}>{[item.inventory_name, item.folder_name].filter(Boolean).join(" / ")}</Text>
              </View>
              <View style={{ maxWidth: "40%", alignItems: "flex-end" }}>
                {!!stock && <Text style={sharedStyles.caption}>{item.quantity === null ? stock : `${stock} on hand`}</Text>}
                {item.already_listed && <Text style={sharedStyles.caption}>Already on list</Text>}
              </View>
              {!item.already_listed && <ForwardIcon width={16} height={16} color={colors.secondary} />}
            </Pressable>
          );
        }}
      />
    </>
  );
}
