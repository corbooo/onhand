import { useEffect, useState } from "react";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { apiGet, apiPost } from "@/lib/api";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type SpaceList = {
  id: string;
  space_id: string;
  name: string;
};

type ListDetail = SpaceList & {
  items: {
    id: string;
    name: string;
    quantity: string;
    purchased: boolean;
  }[];
};

export default function SpaceDetailScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const [newListName, setNewListName] = useState("");

  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [databaseLists, setDatabaseLists] = useState<SpaceList[]>([]);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    setDatabaseLists([]);
    setError(null);

    if (authLoading) return;

    if (!userId || !spaceId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    apiGet<SpaceList[]>(`/spaces/${spaceId}/lists`)
      .then((data) => { if (active) setDatabaseLists(data); })
      .catch((error) => {
        if (active) { setError(error instanceof Error ? error.message: "Could not load lists"); }
      })
      .finally(() => { if (active) setLoading(false); });
    
    return () => { active = false; }
  }, [spaceId, userId, authLoading])

  async function handleCreateList() {
    const name = newListName.trim();

    if (!name || !spaceId || creating) return;

    setCreating(true);

    try {
      const newList = await apiPost<SpaceList>(`/spaces/${spaceId}/lists`, { name });

      setDatabaseLists((current) => [...current, newList]);
      setNewListName("");
    } catch (error) {
      Alert.alert("Could not create list", error instanceof Error ? error.message : "Uknown error");
    } finally {
      setCreating(false);
    }
  }

  async function handleOpenList(listId: string) {
    try {
      const list = await apiGet<ListDetail>(`/lists/${listId}`);

      Alert.alert(list.name, `${list.items.length} saved items`);
    } catch (error) {
      Alert.alert("Could not load list", error instanceof Error ? error.message : "Unknown error");
    }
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

        <Pressable style={sharedStyles.primaryButton} onPress={handleCreateList} disabled={creating}>
          <Text style={sharedStyles.primaryButtonText}>{creating ? "Creating..." : "Create"}</Text>
        </Pressable>
      </View>

      {loading ? (
        <Text style={styles.subtitle}>Loading lists...</Text>
      ) : error ? (
        <Text style={styles.subtitle}>Error: {error}</Text>
      ) : databaseLists.length === 0 ? (
        <Text style={styles.subtitle}>No lists yet. Create one!</Text>
      ) : (
        databaseLists.map((list) => (
          <Link key={list.id} href={{ pathname: "/lists/[listId]", params: { listId: list.id }}} asChild>
            <Pressable key={list.id} style={sharedStyles.card} onPress={() => handleOpenList(list.id)}>
              <Text style={styles.cardTitle}>{list.name}</Text>
              <Text style={styles.subtitle}>Shopping List</Text>
            </Pressable>
          </Link>
        ))
      )}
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