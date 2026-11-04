import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";
import { Header } from "expo-router/build/react-navigation/index.js";

type Grocery = {
  id: number;
  name: string;
  quantity: string;
  purchased: boolean;
};

const initialGroceries: Grocery[] = [
  { id: 1, name: "Oats", quantity: "1 containers", purchased: false },
  { id: 2, name: "Chicken Breast", quantity: "1 Tray", purchased: false },
  { id: 3, name: "2% Milk", quantity: "2 Jugs", purchased: false },
  { id: 4, name: "Broccoli", quantity: "1 bag", purchased: false },
];

export default function ShoppingListScreen() {
  
  const [groceries, setGroceries] = useState<Grocery[]>(initialGroceries);
  const [newItemName, setNewItemName] = useState("");
  const [editing, setEditing] = useState<Grocery | null>(null);

  function togglePurchased(id: number) {
    setGroceries((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, purchased: !item.purchased }
          : item
        )
      );
  }

  function addGrocery() {
    const name = newItemName.trim();

    if (!name) return;

    const newGrocery: Grocery = {
      id: Date.now(),
      name,
      quantity: "1 item",
      purchased: false,
    };

    setGroceries((current) => [...current, newGrocery]);
    setNewItemName("");
  }

  function removeGrocery(id: number) {
    setGroceries((current) => 
      current.filter((item) => item.id !== id)
    );
  }

  function saveEdit() {
    if (!editing) return;

    const name = editing.name.trim();
    const quantity = editing.quantity.trim();
    
    if (!name || !quantity) return;

    setGroceries((current) =>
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
      <View style={styles.header}>
        <Text style={styles.eyebrow}>FAMILY HOUSEHOLD</Text>
        <Text style={styles.title}>Shopping List</Text> 
        <Text style={styles.subtitle}>
          {groceries.filter((item) => !item.purchased).length} items remaining  
        </Text> 
      </View>

      <View style={styles.inputRow}>
        <TextInput 
          style={styles.input}
          placeholder="Add a grocery..."
          placeholderTextColor={colors.muted}
          value={newItemName}
          onChangeText={setNewItemName}
          onSubmitEditing={addGrocery}
        />
        <Pressable style={styles.addButton} onPress={addGrocery}>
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
              placeholder="Grocery Name"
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
        {groceries.map((item) => (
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
            <Pressable onPress={() => removeGrocery(item.id)}>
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
