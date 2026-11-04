import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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

  function togglePurchased(id: number) {
    setGroceries((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, purchased: !item.purchased }
          : item
        )
      );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Shopping List</Text>
      <Text style={styles.subtitle}>Family Household</Text>

      <View style={styles.list}>
        {groceries.map((item) => (
          <Pressable key={item.id} style={styles.item} onPress={() => togglePurchased(item.id)}>
            <Text style={[styles.name, item.purchased && styles.purchased]}>{item.name}</Text>
            <Text style={styles.quantity}>{item.purchased ? "Purchased" : item.quantity}</Text>
          </Pressable>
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
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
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
  }
});
