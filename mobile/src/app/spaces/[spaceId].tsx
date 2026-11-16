import { useEffect, useState } from "react";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import ListIcon from "@/assets/icons/list.svg";

import LoadingIndicator from "@/components/LoadingIndicator";

import { useSpaces } from "@/hooks/useSpaces";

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

  const { spaces, userId, authLoading } = useSpaces();

  const space = spaces.find((item) => item.id === spaceId);
  const SpaceIcon = space?.is_personal ? PersonalIcon : SharedIcon;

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

  async function handleAddList() {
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
      <Stack.Screen options={{ title: "Space" }} />

      <View style={styles.header}>
        <SpaceIcon width={48} height={48} color={colors.secondary} />

        <View style={{ flex: 1 }}>
          <Text style={sharedStyles.title}>
            {space?.name ?? "Space"}
          </Text>

          <Text style={styles.subtitle}>
            {space?.is_personal
              ? "Your private workspace"
              : space
                ? "Shared workspace"
                : "Workspace"}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.sectionHeader}>
        <Text style={styles.section}>Your resources</Text>

        {!loading && !error && userId && (
          <Text style={styles.subtitle}>
            {databaseLists.length} {databaseLists.length === 1
              ? "resource"
              : "resources"}
          </Text>
        )}
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={sharedStyles.input}
          placeholder="New list name..."
          placeholderTextColor={colors.muted}
          value={newListName}
          onChangeText={setNewListName}
          onSubmitEditing={handleAddList}
        />

        <Pressable style={sharedStyles.primaryButton} onPress={handleAddList} disabled={creating}>
          <Text style={sharedStyles.primaryButtonText}>{creating ? "Creating..." : "Add"}</Text>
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

      {authLoading || loading ? (
        <LoadingIndicator />
      ) : !userId ? (
        <Link href="/sign-in" style={styles.explore}>
          Sign in to access your workspace.
        </Link>
      ) : error ? (
        <Text style={styles.subtitle}>{error}</Text>
      ) : databaseLists.length === 0 ? (
        <View style={styles.emptyCard}>
          <ListIcon width={52} height={52} color={colors.primary} />

          <Text style={styles.emptyTitle}>
            Nothing here yet
          </Text>

          <Text style={styles.emptyHint}>
            Add your first list
          </Text>
        </View>
      ) : (
        databaseLists.map((list) => (
          <View key={list.id} style={[sharedStyles.card, styles.listCard]}>
            <View style={styles.listRow}>
              <Link href={{ pathname: "/lists/[listId]", params: { listId: list.id },}} asChild>
                <Pressable style={styles.listLink}>
                  <ListIcon width={30} height={30} color={colors.primary} />

                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{list.name}</Text>
                    <Text style={styles.subtitle}>Shopping List</Text>
                  </View>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginVertical: 20,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 6,
  },
  section: {
    fontSize: 20,
    fontWeight: "600",
    color: colors.text,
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
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  renameAction: {
    color: colors.secondary,
    fontWeight: "600",
  },
  deleteAction: {
    color: colors.danger,
    fontWeight: "600",
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  emptyCard: {
    alignItems: "center",
    padding: 24,
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyHint: {
    fontSize: 14,
    color: colors.secondary,
    textAlign: "center",
    fontWeight: "600",
  },
  explore: {
    color: colors.secondary,
    fontWeight: "600",
    marginTop: 16,
  },
});