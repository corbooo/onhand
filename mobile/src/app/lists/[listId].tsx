import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { type ListItem } from "@/data/sample";
import { useLists } from "@/context/ListsContext";
import { colors } from "@/theme/colors";

export default function ShoppingListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();

  const { lists, itemsByList, renameList, deleteList, updateItems } = useLists();
  const list = lists.find((item) => item.id === listId);
  const items = itemsByList[listId] ?? [];

  const [newItemName, setNewItemName] = useState("");
  const [editing, setEditing] = useState<ListItem | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState("");

  const router = useRouter();

  function startRename() {
    if (!list) return;

    setDraftName(list.name);
    setIsRenaming(true);
  }

  function saveListName() {
    if (!draftName.trim()) return;

    renameList(listId, draftName);
    setIsRenaming(false);
  }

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

  function confirmDeleteList() {
    if (!list) return;

    const spaceId = list.spaceId;

    Alert.alert(
      "Delete list?",
      `Delete "${list.name} and all its items?"`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteList(listId);

            router.dismissTo({
              pathname: "/spaces/[spaceId]",
              params: { spaceId },
            });
          }
        }
      ]
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ title: list?.name ?? "List" }} />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Peronal Space</Text>

        <View style={styles.renameRow}>
          {isRenaming ? (
            <>
            <TextInput 
              style={styles.input}
              value={draftName}
              onChangeText={setDraftName}
              placeholder="List name"
              placeholderTextColor={colors.muted}
              onSubmitEditing={saveListName}  
            />

            <Pressable onPress={saveListName}>
              <Text style={styles.edit}>Save</Text>
            </Pressable>

            <Pressable onPress={() => setIsRenaming(false)}>
              <Text style={styles.remove}>Cancel</Text>
            </Pressable>
            </>
          ) : (
            <>
            <Text style={[styles.title, { flex: 1 }]}>
              {list?.name ?? "List not found"}
            </Text>

            <Pressable onPress={startRename} disabled={!list}>
              <Text style={styles.edit}>Rename</Text>
            </Pressable>
            </>
          )}
        </View>
        
        <Text style={styles.subtitle}>
          {items.filter((item) => !item.purchased).length} items remaining  
        </Text> 

        <Pressable style={styles.deleteButton} onPress={confirmDeleteList}>
          <Text style={styles.remove}>Delete List</Text>
        </Pressable>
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
  renameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  deleteButton: {
    alignSelf: "flex-start",
    marginTop: 16,
  },
});