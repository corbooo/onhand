import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, Stack, useLocalSearchParams, useRouter } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import ListIcon from "@/assets/icons/list.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import SortIcon from "@/assets/icons/sort.svg";

import ContextMenu from "@/components/ContextMenu";
import EmptyState from "@/components/EmptyState";
import LoadingIndicator from "@/components/LoadingIndicator";
import MessageDialog from "@/components/MessageDialog";
import NameDialog from "@/components/NameDialog";

import { useSpaces } from "@/hooks/useSpaces";

import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type SpaceList = {
  id: string;
  space_id: string;
  name: string;
};

type SortOrder = "default" | "asc" | "desc";

export default function SpaceDetailScreen() {
  const { spaceId, create } = useLocalSearchParams<{ spaceId: string; create?: string }>();
  const [createOpen, setCreateOpen] = useState(false);
  const [newListName, setNewListName] = useState("");

  const { spaces, userId, authLoading } = useSpaces();
  const router = useRouter();

  const space = spaces.find((item) => item.id === spaceId);
  const SpaceIcon = space?.is_personal ? PersonalIcon : SharedIcon;

  const [databaseLists, setDatabaseLists] = useState<SpaceList[]>([]);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingList, setEditingList] = useState<SpaceList | null>(null);
  const [deletingList, setDeletingList] = useState<SpaceList | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [draftListName, setDraftListName] = useState("");
  const [busyListId, setBusyListId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menuList, setMenuList] = useState<SpaceList | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("default");
  const [sortOpen, setSortOpen] = useState(false);

  const sortedLists = [...databaseLists].sort((a, b) => {
    if (sortOrder === "asc") {
      return a.name.localeCompare(b.name);
    }

    if (sortOrder === "desc") {
      return b.name.localeCompare(a.name);
    }

    return 0;
  })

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
      .then((data) => {
        if (active) setDatabaseLists(data);
      })
      .catch((error) => {
        if (active) {
          setError(error instanceof Error ? error.message : "Could not load lists");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [spaceId, userId, authLoading]);

  useEffect(() => {
    if (create !== "list" || authLoading || loading) return;

    router.setParams({ create: "" });

    if (userId && !error) {
      setNewListName("");
      setNameError(null);
      setCreateOpen(true);
    }
  }, [create, router, userId, authLoading, loading, error]);

  async function handleAddList() {
    const name = newListName.trim();

    if (!name || !spaceId || creating) return;

    setCreating(true);
    setNameError(null);

    try {
      const newList = await apiPost<SpaceList>(`/spaces/${spaceId}/lists`, { name });

      setDatabaseLists((current) => [...current, newList]);
      setNewListName("");
      setCreateOpen(false);
    } catch (error) {
      setNameError(error instanceof Error ? error.message : "Could not create list");
    } finally {
      setCreating(false);
    }
  }

  function startRename(list: SpaceList) {
    setNameError(null);
    setEditingList(list);
    setDraftListName(list.name);
  }

  async function saveRename() {
    if (!editingList || busyListId) return;

    const name = draftListName.trim();

    if (!name) {
      setNameError("List name cannot be blank");
      return;
    }

    setBusyListId(editingList.id);
    setNameError(null);

    try {
      const updated = await apiPatch<SpaceList>(`/lists/${editingList.id}`, { name });

      setDatabaseLists((current) =>
        current.map((list) => (list.id === updated.id ? updated : list)),
      );

      setEditingList(null);
    } catch (error) {
      setNameError(error instanceof Error ? error.message : "Could not rename list");
    } finally {
      setBusyListId(null);
    }
  }

  async function removeList(listId: string) {
    if (busyListId) return;

    setBusyListId(listId);
    setDeleteError(null);

    try {
      await apiDelete(`/lists/${listId}`);

      setDatabaseLists((current) => current.filter((list) => list.id !== listId));

      if (editingList?.id === listId) {
        setEditingList(null);
      }
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete list");
    } finally {
      setBusyListId(null);
    }
  }

  function confirmDeleteList(list: SpaceList) {
    setDeleteError(null);
    setDeletingList(list);
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <Pressable
        style={styles.backButton}
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/(tabs)/spaces");
          }
        }}
      >
        <View style={{ transform: [{ rotate: "180deg" }] }}>
          <ForwardIcon width={20} height={20} color={colors.muted} />
        </View>
      </Pressable>

      <View style={styles.header}>
        <SpaceIcon width={48} height={48} color={colors.secondary} />

        <Text style={sharedStyles.title}>{space?.name ?? "Space"}</Text>

        <Text style={[sharedStyles.subtitle, styles.subtitle]}>
          {space?.is_personal ? "Your private workspace" : space ? "Shared workspace" : "Workspace"}
        </Text>
      </View>

      <View style={sharedStyles.divider} />

      <View style={[sharedStyles.rowBetween, styles.sectionHeader]}>
        <Text style={sharedStyles.sectionTitle}>Your resources</Text>

        {!loading && !error && userId && (
          <Text style={[sharedStyles.subtitle, styles.subtitle]}>
            {databaseLists.length} {databaseLists.length === 1 ? "resource" : "resources"}
          </Text>
        )}

        <Pressable onPress={() => setSortOpen(true)}>
          <SortIcon width={24} height={24} color={colors.muted} />
        </Pressable>
      </View>

      <NameDialog
        visible={createOpen}
        title="New list"
        value={newListName}
        confirmLabel="Create"
        busy={creating}
        error={nameError}
        onChangeText={setNewListName}
        onConfirm={handleAddList}
        onClose={() => setCreateOpen(false)}
      />

      <NameDialog
        visible={editingList !== null}
        title="Rename list"
        value={draftListName}
        confirmLabel="Save"
        busy={busyListId !== null}
        error={nameError}
        onChangeText={setDraftListName}
        onConfirm={saveRename}
        onClose={() => setEditingList(null)}
      />

      <ContextMenu
        visible={menuList !== null}
        title={menuList?.name ?? ""}
        onClose={() => setMenuList(null)}
        actions={
          menuList
            ? [
                { label: "Rename", onPress: () => startRename(menuList) },
                { label: "Delete", onPress: () => confirmDeleteList(menuList) },
              ]
            : []
        }
      />

      <ContextMenu 
        visible={sortOpen}
        title="Sort resources"
        onClose={() => setSortOpen(false)}
        actions={[
          { label: "Default", onPress: () => setSortOrder("default")},
          { label: "Name: A-Z", onPress: () => setSortOrder("asc")},
          { label: "Name: Z-A", onPress: () => setSortOrder("desc")},
        ]}
      />

      <MessageDialog
        visible={deletingList !== null}
        title="Delete list?"
        message={`"${deletingList?.name}" and all its items will be permanently deleted.`}
        confirmLabel="Delete"
        destructive
        busy={busyListId !== null}
        error={deleteError}
        onConfirm={() => {
          if (deletingList) {
            void removeList(deletingList.id);
          }
        }}
        onClose={() => setDeletingList(null)}
      />

      {authLoading || loading ? (
        <LoadingIndicator />
      ) : !userId ? (
        <Link href="/sign-in" style={[sharedStyles.actionText, styles.explore]}>
          Sign in to access your workspace.
        </Link>
      ) : error ? (
        <Text style={[sharedStyles.subtitle, styles.subtitle]}>{error}</Text>
      ) : databaseLists.length === 0 ? (
        <EmptyState
          icon={<ListIcon width={52} height={52} color={colors.primary} />}
          title="Nothing here yet"
          hint="Add your first list"
          onPress={() => router.setParams({ create: "list" })}
        />
      ) : (
        <ScrollView
          style={styles.resources}
          contentContainerStyle={styles.resourceContent}
          showsVerticalScrollIndicator={false}
        >
          {sortedLists.map((list) => (
            <View key={list.id} style={[sharedStyles.card, styles.listCard]}>
              <View style={[sharedStyles.row, styles.listRow]}>
                <Link href={{ pathname: "/lists/[listId]", params: { listId: list.id } }} asChild>
                  <Pressable style={StyleSheet.flatten([sharedStyles.row, styles.listLink])}>
                    <ListIcon width={30} height={30} color={colors.primary} />

                    <View style={{ flex: 1 }}>
                      <Text style={sharedStyles.itemTitle}>{list.name}</Text>
                    </View>
                  </Pressable>
                </Link>

                <Pressable
                  style={styles.moreButton}
                  onPress={() => setMenuList(list)}
                  disabled={busyListId !== null}
                >
                  <Text style={styles.moreIcon}>⋮</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  backButton: {
    width: 40,
    height: 40,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  header: {
    gap: 12,
    marginTop: 8,
    marginBottom: 24,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  subtitle: {
    marginTop: 6,
  },
  resources: {
    flex: 1,
  },
  resourceContent: {
    gap: 12,
    paddingBottom: 90,
  },
  listCard: {
    padding: 16,
  },
  listRow: {
    gap: 12,
  },
  listLink: {
    flex: 1,
    gap: 14,
  },
  moreButton: {
    width: 40,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  moreIcon: {
    fontSize: 24,
    color: colors.muted,
  },
  explore: {
    marginTop: 16,
  },
});
