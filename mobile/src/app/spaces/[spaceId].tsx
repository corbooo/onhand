import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, Stack, useLocalSearchParams, useRouter } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import ListIcon from "@/assets/icons/list.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import SortIcon from "@/assets/icons/sort.svg";

import DropdownMenu from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import NameDialog from "@/components/dialogs/NameDialog";

import { useScreenActions } from "@/context/MenuContext";
import { useSpaces } from "@/hooks/useSpaces";

import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ResourceType = "list" | "inventory";

type ResourceResponse = {
  id: string;
  space_id: string;
  name: string;
};

type SpaceResource = ResourceResponse & {
  type: ResourceType;
};

type SortOrder = "default" | "asc" | "desc";

const resourcePaths = {
  list: "lists",
  inventory: "inventories",
} as const;

export default function SpaceDetailScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const router = useRouter();
  const { spaces, userId, authLoading } = useSpaces();

  const [resources, setResources] = useState<SpaceResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createType, setCreateType] = useState<ResourceType | null>(null);
  const [newResourceName, setNewResourceName] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingResource, setEditingResource] = useState<SpaceResource | null>(null);
  const [draftResourceName, setDraftResourceName] = useState("");
  const [deletingResource, setDeletingResource] = useState<SpaceResource | null>(null);
  const [busyResourceId, setBusyResourceId] = useState<string | null>(null);

  const [nameError, setNameError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [sortOrder, setSortOrder] = useState<SortOrder>("default");

  const space = spaces.find((item) => item.id === spaceId);
  const SpaceIcon = space?.is_personal ? PersonalIcon : SharedIcon;

  const sortedResources = [...resources].sort((a, b) => {
    if (sortOrder === "asc") {
      return a.name.localeCompare(b.name);
    }

    if (sortOrder === "desc") {
      return b.name.localeCompare(a.name);
    }

    return 0;
  });

  useEffect(() => {
    let active = true;

    setResources([]);
    setError(null);

    if (authLoading) return;

    if (!userId || !spaceId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    Promise.all([
      apiGet<ResourceResponse[]>(`/spaces/${spaceId}/lists`),
      apiGet<ResourceResponse[]>(`/spaces/${spaceId}/inventories`),
    ])
      .then(([lists, inventories]) => {
        if (active) {
          setResources([
            ...lists.map((list): SpaceResource => ({
              ...list,
              type: "list",
            })),
            ...inventories.map((inventory): SpaceResource => ({
              ...inventory,
              type: "inventory",
            })),
          ]);
        }
      })
      .catch((error) => {
        if (active) {
          setError(error instanceof Error ? error.message : "Could not load resources");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [spaceId, userId, authLoading]);

  function openCreateDialog(type: ResourceType) {
    setNewResourceName("");
    setNameError(null);
    setCreateType(type);
  }

  async function handleAddResource() {
    const name = newResourceName.trim();

    if (!name || !spaceId || !createType || creating) return;

    setCreating(true);
    setNameError(null);

    try {
      const newResource = await apiPost<ResourceResponse>(
        `/spaces/${spaceId}/${resourcePaths[createType]}`,
        { name },
      );

      setResources((current) => [...current, { ...newResource, type: createType }]);

      setNewResourceName("");
      setCreateType(null);
    } catch (error) {
      setNameError(error instanceof Error ? error.message : "Could not create resource");
    } finally {
      setCreating(false);
    }
  }

  function startRename(resource: SpaceResource) {
    setNameError(null);
    setEditingResource(resource);
    setDraftResourceName(resource.name);
  }

  async function saveRename() {
    if (!editingResource || busyResourceId) return;

    const name = draftResourceName.trim();

    if (!name) {
      setNameError("Name cannot be blank");
      return;
    }

    setBusyResourceId(editingResource.id);
    setNameError(null);

    try {
      const updated = await apiPatch<ResourceResponse>(
        `/${resourcePaths[editingResource.type]}/${editingResource.id}`,
        { name },
      );

      setResources((current) =>
        current.map((resource) =>
          resource.id === updated.id && resource.type === editingResource.type
            ? { ...resource, ...updated }
            : resource,
        ),
      );

      setEditingResource(null);
    } catch (error) {
      setNameError(error instanceof Error ? error.message : "Could not rename resource");
    } finally {
      setBusyResourceId(null);
    }
  }

  async function removeResource(resource: SpaceResource) {
    if (busyResourceId) return;

    setBusyResourceId(resource.id);
    setDeleteError(null);

    try {
      await apiDelete(`/${resourcePaths[resource.type]}/${resource.id}`);

      setResources((current) =>
        current.filter((item) => item.id !== resource.id || item.type !== resource.type),
      );

      setDeletingResource(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete resource");
    } finally {
      setBusyResourceId(null);
    }
  }

  function confirmDeleteResource(resource: SpaceResource) {
    setDeleteError(null);
    setDeletingResource(resource);
  }

  const canCreate = !!userId && !!spaceId && !authLoading && !loading && !error && !creating;

  useScreenActions([
    {
      label: "New List",
      enabled: canCreate,
      onPress: () => openCreateDialog("list"),
    },
    {
      label: "New Inventory",
      enabled: canCreate,
      onPress: () => openCreateDialog("inventory"),
    },
    {
      label: "New Folder",
      enabled: false,
    },
  ]);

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
            {resources.length} {resources.length === 1 ? "resource" : "resources"}
          </Text>
        )}

        <DropdownMenu
          trigger={<SortIcon width={24} height={24} color={colors.muted} />}
          actions={[
            { label: "Default", onPress: () => setSortOrder("default") },
            { label: "Name: A-Z", onPress: () => setSortOrder("asc") },
            { label: "Name: Z-A", onPress: () => setSortOrder("desc") },
          ]}
        />
      </View>

      <NameDialog
        visible={createType !== null}
        title={`New ${createType ?? "resource"}`}
        value={newResourceName}
        confirmLabel="Create"
        busy={creating}
        error={nameError}
        onChangeText={setNewResourceName}
        onConfirm={handleAddResource}
        onClose={() => setCreateType(null)}
      />

      <NameDialog
        visible={editingResource !== null}
        title={`Rename ${editingResource?.type ?? "resource"}`}
        value={draftResourceName}
        confirmLabel="Save"
        busy={busyResourceId !== null}
        error={nameError}
        onChangeText={setDraftResourceName}
        onConfirm={saveRename}
        onClose={() => setEditingResource(null)}
      />

      <MessageDialog
        visible={deletingResource !== null}
        title={`Delete ${deletingResource?.type ?? "resource"}?`}
        message={`"${deletingResource?.name}" and all its items will be permanently deleted.`}
        confirmLabel="Delete"
        destructive
        busy={busyResourceId !== null}
        error={deleteError}
        onConfirm={() => {
          if (deletingResource) {
            void removeResource(deletingResource);
          }
        }}
        onClose={() => setDeletingResource(null)}
      />

      {authLoading || loading ? (
        <LoadingIndicator />
      ) : !userId ? (
        <Link href="/sign-in" style={[sharedStyles.actionText, styles.explore]}>
          Sign in to access your workspace.
        </Link>
      ) : error ? (
        <Text style={[sharedStyles.subtitle, styles.subtitle]}>{error}</Text>
      ) : resources.length === 0 ? (
        <EmptyState
          icon={<ListIcon width={52} height={52} color={colors.primary} />}
          title="Nothing here yet"
          hint="Add your first list"
          onPress={() => openCreateDialog("list")}
        />
      ) : (
        <ScrollView
          style={styles.resources}
          contentContainerStyle={styles.resourceContent}
          showsVerticalScrollIndicator={false}
        >
          {sortedResources.map((resource) => (
            <View key={resource.id} style={[sharedStyles.card, styles.resourceCard]}>
              <View style={[sharedStyles.row, styles.resourceRow]}>
                <Link
                  href={
                    resource.type === "list"
                      ? { pathname: "/lists/[listId]", params: { listId: resource.id } }
                      : {
                          pathname: "/inventories/[inventoryId]",
                          params: { inventoryId: resource.id },
                        }
                  }
                  asChild
                >
                  <Pressable style={StyleSheet.flatten([sharedStyles.row, styles.resourceLink])}>
                    {resource.type === "list" ? (
                      <ListIcon width={26} height={26} color={colors.primary} />
                    ) : (
                      <InventoryIcon width={26} height={26} color={colors.inventory} />
                    )}

                    <View style={{ flex: 1 }}>
                      <Text style={sharedStyles.itemTitle}>{resource.name}</Text>
                    </View>
                  </Pressable>
                </Link>

                <DropdownMenu
                  actions={[
                    { label: "Rename", onPress: () => startRename(resource) },
                    {
                      label: "Delete",
                      onPress: () => confirmDeleteResource(resource),
                      destructive: true,
                    },
                  ]}
                  disabled={busyResourceId !== null}
                />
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
  resourceCard: {
    padding: 16,
  },
  resourceRow: {
    gap: 12,
  },
  resourceLink: {
    flex: 1,
    gap: 14,
  },
  explore: {
    marginTop: 16,
  },
});
