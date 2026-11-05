import { useState } from "react";
import { Link, Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "@/theme/colors";
import { useLists } from "@/context/ListsContext";

export default function SpaceDetailScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const router = useRouter();

  const { lists, createList } = useLists();
  const [newListName, setNewListName] = useState("");

  function handleCreateList() {
    const id = createList(spaceId, newListName);

    if (!id) return;

    setNewListName("");
    router.push({
      pathname: "/lists/[listId]",
      params: { listId: id },
    });
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "Personal" }} />

      <Text style={styles.title}>Personal</Text>
      <Text style={styles.subtitle}>Your private space</Text>

      <Text style={styles.section}>Lists</Text>

    <View style={styles.inputRow}>
      <TextInput
        style={styles.input}
        placeholder="New list name..."
        placeholderTextColor={colors.muted}
        value={newListName}
        onChangeText={setNewListName}
        onSubmitEditing={handleCreateList}
      />

      <Pressable style={styles.addButton} onPress={handleCreateList}>
        <Text style={styles.addButtonText}>Create</Text>
      </Pressable>
    </View>

      {lists
        .filter((list) => list.spaceId === spaceId)
        .map((list) => (
          <Link key={list.id} href={{ pathname: "/lists/[listId]", params: { listId: list.id },}} asChild>
            <Pressable style={styles.card}>
              <Text style={styles.cardTitle}>{list.name}</Text>
              <Text style={styles.subtitle}>Shopping List</Text>
            </Pressable>
          </Link>
        ))}
        </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: 24,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 6,
  },
  section: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    marginTop: 32,
    marginBottom: 12,
  },
  card: {
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  inputRow: {
  flexDirection: "row",
  gap: 8,
  marginBottom: 16,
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
});