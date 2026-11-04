import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
      <Text style={styles.title}>Shopping List</Text>
      <Text style={styles.subtitle}>Family Household</Text>
      <View style={styles.inputRow}>
        <TextInput 
          style={styles.input}
          placeholder="Add a grocery..."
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
            />
            <TextInput 
              style={styles.input}
              value={editing.quantity}
              onChangeText={(quantity) => setEditing({ ...editing, quantity })}
              placeholder="Quantity"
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
    backgroundColor: "#f8fafc",
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
  },
  subtitle: {
    color: "#64748b",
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
    borderRadius: 12,
    backgroundColor: "#ffffff",
  },
  itemContent: {
    flex: 1,
  },
  remove: {
    color: "#dc2626",
    fontWeight: "600",
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
  },
  quantity: {
    color: "#64748b",
    marginTop: 4,
  },
  purchased: {
    textDecorationLine: "line-through",
    color: "#94a3b8",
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
    borderColor: "#cbd5e1",
    borderRadius: 8,
    backgroundColor: "#ffffff",
  },
  addButton: {
    justifyContent: "center",
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: "#0d9488",
  },
  addButtonText: {
    color: "#ffffff",
    fontWeight: "600",
  },
  edit: {
    color: "#334155",
    fontWeight: "600",
    marginRight: 16,
  }
});
