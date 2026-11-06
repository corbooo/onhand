import { useState } from "react";
import { Link, Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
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
    <View style={sharedStyles.screen}>
      <Stack.Screen options={{ title: "Personal" }} />

      <Text style={sharedStyles.title}>Personal</Text>
      <Text style={styles.subtitle}>Your private space</Text>

      <Text style={styles.section}>Lists</Text>

    <View style={styles.inputRow}>
      <TextInput
        style={sharedStyles.input}
        placeholder="New list name..."
        placeholderTextColor={colors.muted}
        value={newListName}
        onChangeText={setNewListName}
        onSubmitEditing={handleCreateList}
      />

      <Pressable style={sharedStyles.primaryButton} onPress={handleCreateList}>
        <Text style={sharedStyles.primaryButtonText}>Create</Text>
      </Pressable>
    </View>

      {lists
        .filter((list) => list.spaceId === spaceId)
        .map((list) => (
          <Link key={list.id} href={{ pathname: "/lists/[listId]", params: { listId: list.id },}} asChild>
            <Pressable style={sharedStyles.card}>
              <Text style={styles.cardTitle}>{list.name}</Text>
              <Text style={styles.subtitle}>Shopping List</Text>
            </Pressable>
          </Link>
        ))}
        </View>
  );
}

const styles = StyleSheet.create({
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
});