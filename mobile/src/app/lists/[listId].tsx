import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";
import { colors } from "@/theme/colors";
import { shoppingLists, type ListItem } from "@/data/sample";
import { useListItems } from "@/context/ListItemsContext";

export default function ShoppingListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();

  const list = shoppingLists.find((item) => item.id === listId);

  const { itemsByList, updateItems } = useListItems();
  const items = itemsByList[listId] ?? [];

  const [newItemName, setNewItemName] = useState("");
  const [editing, setEditing] = useState<ListItem | null>(null);

  function togglePurchased(id: number) {
    updateItems(listId, (current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, purchased: !item.purchased }
          : item
      )
    );
  }

  function addItem() {
    const name = newItemName.trim();

    if (!name) return;

    const newItem: ListItem = {
      id: Date.now(),
      name,
      quantity: "",
      purchased: false,
    };

    updateItems(listId, (current) => [...current, newItem]);
    setNewItemName("");
  }

  function removeItem(id: number) {
    updateItems(listId, (current) => 
      current.filter((item) => item.id !== id)
    );
  }

  function saveEdit() {
    if (!editing) return;

    const name = editing.name.trim();
    const quantity = editing.quantity.trim();
    
    if (!name) return;

    updateItems(listId, (current) =>
      current.map((item) =>
        item.id === editing.id
          ? { ...item, name, quantity }
          : item
      )
    );

    setEditing(null);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ title: list?.name ?? "List" }} />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Peronal Space</Text>
        <Text style={styles.title}>{list?.name ?? "List not found"}</Text> 
        <Text style={styles.subtitle}>
          {items.filter((item) => !item.purchased).length} items remaining  
        </Text> 
      </View>

      <View style={styles.inputRow}>
        <TextInput 
          style={styles.input}
          placeholder="Add an item..."
          placeholderTextColor={colors.muted}
          value={newItemName}
          onChangeText={setNewItemName}
          onSubmitEditing={addItem}
        />
        <Pressable style={styles.addButton} onPress={addItem}>
          <Text style={styles.addButtonText}>Add</Text>
        </Pressable>
      </View>

      {editing && (
        <View>
          <View style={styles.inputRow}>
            <TextInput 
              style={styles.input}
              value={editing.name}
              onChangeText={(name) => setEditing({ ...editing, name })}
              placeholder="Item name"
              placeholderTextColor={colors.muted}
            />
            <TextInput 
              style={styles.input}
              value={editing.quantity}
              onChangeText={(quantity) => setEditing({ ...editing, quantity })}
              placeholder="Quantity"
              placeholderTextColor={colors.muted}
            />
          </View>

          <View style={styles.inputRow}>
            <Pressable style={styles.addButton} onPress={saveEdit}>
              <Text style={styles.addButtonText}>Save</Text>
            </Pressable>

            <Pressable onPress={() => setEditing(null)}>
              <Text style={styles.remove}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.list}>
        {items.map((item) => (
          <View key={item.id} style={styles.item}>
            <Pressable style={styles.itemContent} onPress={() => togglePurchased(item.id)}>
              <Text style={[styles.name, item.purchased && styles.purchased]}>
                {item.name}
              </Text>
              <Text style={styles.quantity}>
                {item.purchased ? "Purchased" : item.quantity}
              </Text>
            </Pressable>

            <Pressable onPress={() => setEditing({ ... item })}>
              <Text style={styles.edit}>Edit</Text>
            </Pressable>
            <Pressable onPress={() => removeItem(item.id)}>
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: 24,
    backgroundColor: colors.background,
  },
  header: {
    marginBottom: 8,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.secondary,
    marginBottom: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 4,
  },
  list: {
    marginTop: 28,
    gap: 12,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  itemContent: {
    flex: 1,
  },
  remove: {
    color: colors.danger,
    fontWeight: "600",
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  quantity: {
    color: colors.muted,
    marginTop: 4,
  },
  purchased: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 24,
  },
  input: {
    flex: 1,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  addButton: {
    justifyContent: "center",
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  addButtonText: {
    color: colors.onPrimary,
    fontWeight: "600",
  },
  edit: {
    color: colors.secondary,
    fontWeight: "600",
    marginRight: 16,
  },
});