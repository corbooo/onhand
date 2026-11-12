import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ShoppingItem = {
  id: string;
  name: string;
  quantity: string;
  purchased: boolean;
};

type ListDetail = {
  id: string;
  space_id: string;
  name: string;
  items: ShoppingItem[];
};

export default function ListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [list, setList] = useState<ListDetail | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    setList(null);
    setError(null);

    if (authLoading || !userId || !listId) {
      setLoading(authLoading);
      return () => { active = false; };
    }

    setLoading(true);

    apiGet<ListDetail>(`/lists/${listId}`)
      .then((data) => { if (active) setList(data); })
      .catch((err) => {
        if (active) { setError( err instanceof Error ? err.message : "Could not load list"); }
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [listId, userId, authLoading]);

  async function addItem() {
    const name = newItemName.trim();

    if (!name || !list || adding) return;

    setAdding(true);

    try {
      const newItem = await apiPost<ShoppingItem>(`/lists/${list.id}/items`, { name });

      setList((current) =>
        current
          ? { ...current, items: [...current.items, newItem] }
          : current
      );

      setNewItemName("");
    } catch (err) {
      Alert.alert("Could not add item", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setAdding(false);
    }
  }

  async function togglePurchased(item: ShoppingItem) {
    if (!list || updatingItemId) return;

    setUpdatingItemId(item.id);

    try {
      const updated = await apiPatch<ShoppingItem>(`/lists/${list.id}/items/${item.id}`, { purchased: !item.purchased });

      setList((current) =>
        current
          ? {
            ...current,
            items: current.items.map((existing) =>
              existing.id === updated.id ? updated : existing
            ),
          }
          : current
        );
    } catch (error) {
      Alert.alert("Could not update item", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function removeItem(itemId: string) {
    if (!list || updatingItemId) return;

    setUpdatingItemId(itemId);

    try {
      await apiDelete(`/lists/${list.id}/items/${itemId}`);

      setList((current) =>
        current
          ? {
              ...current,
              items: current.items.filter((item) => item.id !== itemId),
            }
          : current
      );
    } catch (error) {
      Alert.alert("Could not remove item", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function saveEdit() {
    if (!list || !editing || updatingItemId) return;

    const name = editing.name.trim();

    if (!name) {
      Alert.alert("Invalid name", "Item name cannot be blank.");
      return;
    }

    setUpdatingItemId(editing.id);

    try {
      const updated = await apiPatch<ShoppingItem>(
        `/lists/${list.id}/items/${editing.id}`,
        {
          name,
          quantity: editing.quantity.trim(),
        }
      );

      setList((current) =>
        current
          ? {
            ...current,
            items: current.items.map((item) =>
              item.id === updated.id ? updated : item
            ),
          }
          : current
        );

        setEditing(null);
    } catch (error) {
      Alert.alert("Could not save item", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setUpdatingItemId(null);
    }
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ title: list?.name ?? "Shopping List" }} />

      {loading ? (
        <Text style={styles.subtitle}>Loading list...</Text>
      ) : error ? (
        <Text style={styles.subtitle}>Error: {error}</Text>
      ) : !userId ? (
        <Text style={styles.subtitle}>Sign in to view this list.</Text>
      ) : !list ? (
        <Text style={styles.subtitle}>List not found.</Text>
      ) : (
        <>
          <Text style={sharedStyles.title}>{list.name}</Text>

          <Text style={styles.subtitle}>
            {list.items.filter((item) => !item.purchased).length} items remaining
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              style={sharedStyles.input}
              placeholder="Add an item..."
              placeholderTextColor={colors.muted}
              value={newItemName}
              onChangeText={setNewItemName}
              onSubmitEditing={addItem}
            />

            <Pressable style={sharedStyles.primaryButton} onPress={addItem} disabled={adding}>
              <Text style={sharedStyles.primaryButtonText}>
                {adding ? "Adding..." : "Add"}
              </Text>
            </Pressable>
          </View>

          {editing && (
            <View style={{ marginTop: 16, gap: 12 }}>
              <View style={styles.inputRow}>
                <TextInput
                  style={sharedStyles.input}
                  value={editing.name}
                  onChangeText={(name) => setEditing({ ...editing, name })}
                  placeholder="Item name"
                  placeholderTextColor={colors.muted}
                />

                <TextInput
                  style={sharedStyles.input}
                  value={editing.quantity}
                  onChangeText={(quantity) => setEditing({ ...editing, quantity })}
                  placeholder="Quantity (optional)"
                  placeholderTextColor={colors.muted}
                />
              </View>

              <View style={{ flexDirection: "row", gap: 20 }}>
                <Pressable onPress={saveEdit} disabled={updatingItemId !== null}>
                  <Text style={styles.edit}>Save</Text>
                </Pressable>

                <Pressable onPress={() => setEditing(null)}>
                  <Text style={styles.remove}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          )}

          <View style={styles.list}>
            {list.items.length === 0 ? (
              <Text style={styles.subtitle}>No items yet.</Text>
            ) : (
              list.items.map((item) => (
                <View key={item.id} style={styles.item}>
                  <Pressable style={{ flex: 1 }} onPress={() => togglePurchased(item)} disabled={updatingItemId !== null}>
                    <Text style={[styles.name, item.purchased && styles.purchased,]}>
                      {item.name}
                    </Text>

                    {(item.purchased || !!item.quantity) && (
                      <Text style={styles.subtitle}>
                        {item.purchased ? "Purchased" : item.quantity}
                      </Text>
                    )}
                  </Pressable>
                  <Pressable onPress={() => setEditing({ ...item })} disabled={updatingItemId !== null}>
                    <Text style={styles.edit}>Edit</Text>
                  </Pressable>

                  <Pressable disabled={updatingItemId !== null} onPress={() =>
                      Alert.alert("Remove item?", `Remove "${item.name}" from this list?`,
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Remove",
                            style: "destructive",
                            onPress: () => void removeItem(item.id),
                          },
                        ]
                      )
                    }
                  >
                    <Text style={styles.remove}>Remove</Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    color: colors.muted,
    marginTop: 4,
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 24,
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
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  purchased: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  edit: {
    color: colors.secondary,
    fontWeight: "600",
    marginLeft: 12,
  },
  remove: {
    color: colors.danger,
    fontWeight: "600",
    marginLeft: 12,
  },
});