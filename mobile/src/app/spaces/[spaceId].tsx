import { useEffect, useState } from "react";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type SpaceList = {
  id: string;
  space_id: string;
  name: string;
};

export default function SpaceDetailScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const [newListName, setNewListName] = useState("");

  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [databaseLists, setDatabaseLists] = useState<SpaceList[]>([]);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editingList, setEditingList] = useState<SpaceList | null>(null);
  const [draftListName, setDraftListName] = useState("");
  const [busyListId, setBusyListId] = useState<string | null>(null);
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

  function startRename(list: SpaceList) {
    setEditingList(list);
    setDraftListName(list.name);
  }

  async function saveRename() {
    if (!editingList || busyListId) return;

    const name = draftListName.trim();

    if (!name) {
      Alert.alert("Invalid name", "List name cannot be blank.");
      return;
    }

    setBusyListId(editingList.id);

    try {
      const updated = await apiPatch<SpaceList>(`/lists/${editingList.id}`, { name });

      setDatabaseLists((current) =>
        current.map((list) =>
          list.id === updated.id ? updated : list
        )
      );

      setEditingList(null);
    } catch (error) {
      Alert.alert("Could not rename list", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setBusyListId(null);
    }
  }

  async function removeList(listId: string) {
    if (busyListId) return;

    setBusyListId(listId);

    try {
      await apiDelete(`/lists/${listId}`);

      setDatabaseLists((current) =>
        current.filter((list) => list.id !== listId)
      );

      if (editingList?.id === listId) {
        setEditingList(null);
      }
    } catch (error) {
      Alert.alert("Could not delete list", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setBusyListId(null);
    }
  }

  function confirmDeleteList(list: SpaceList) {
    Alert.alert("Delete list?", `Permanently delete "${list.name}" and all its items?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void removeList(list.id),
        },
      ]
    );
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

      {editingList && (
        <View style={styles.renamePanel}>
          <Text style={styles.subtitle}>
            Renaming: {editingList.name}
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              style={sharedStyles.input}
              value={draftListName}
              onChangeText={setDraftListName}
              placeholder="List name"
              placeholderTextColor={colors.muted}
              maxLength={100}
            />

            <Pressable onPress={saveRename} disabled={busyListId !== null}>
              <Text style={styles.renameAction}>Save</Text>
            </Pressable>

            <Pressable onPress={() => setEditingList(null)}>
              <Text style={styles.deleteAction}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}

      {loading ? (
        <Text style={styles.subtitle}>Loading lists...</Text>
      ) : error ? (
        <Text style={styles.subtitle}>Error: {error}</Text>
      ) : databaseLists.length === 0 ? (
        <Text style={styles.subtitle}>No lists yet. Create one!</Text>
      ) : (
          databaseLists.map((list) => (
            <View key={list.id} style={[sharedStyles.card, styles.listCard]}>
              <View style={styles.listRow}>
                <Link href={{ pathname: "/lists/[listId]", params: { listId: list.id },}} asChild>
                  <Pressable style={styles.listLink}>
                    <Text style={styles.cardTitle}>{list.name}</Text>
                    <Text style={styles.subtitle}>Shopping List</Text>
                  </Pressable>
                </Link>

                <Pressable onPress={() => startRename(list)} disabled={busyListId !== null}>
                  <Text style={styles.renameAction}>Rename</Text>
                </Pressable>

                <Pressable onPress={() => confirmDeleteList(list)} disabled={busyListId !== null}>
                  <Text style={styles.deleteAction}>Delete</Text>
                </Pressable>
              </View>
            </View>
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
  renamePanel: {
    marginTop: 16,
  },
  listCard: {
    marginTop: 12,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  listLink: {
    flex: 1,
  },
  renameAction: {
    color: colors.secondary,
    fontWeight: "600",
  },
  deleteAction: {
    color: colors.danger,
    fontWeight: "600",
  },
});