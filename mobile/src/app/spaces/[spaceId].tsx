import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, Stack, useLocalSearchParams } from "expo-router";

import InventoryIcon from "@/assets/icons/inventory.svg";
import ListIcon from "@/assets/icons/list.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import SortIcon from "@/assets/icons/sort.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import DropdownMenu from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import NameDialog from "@/components/dialogs/NameDialog";
import ResourceCard from "@/components/spaces/ResourceCard";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";
import StatCard from "@/components/ui/StatCard";

import { useScreenActions } from "@/context/MenuContext";
import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { useSpaceResources } from "@/features/spaces/hooks/useSpaceResources";
import type { ResourceType, SpaceResource } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SortOrder = "default" | "asc" | "desc";
type ResourceFilter = "all" | ResourceType;
type ResourceEditor = { name: string } & (
  { mode: "create"; type: ResourceType } | { mode: "rename"; resource: SpaceResource }
);

const RESOURCE_FILTERS = [
  { value: "all", label: "All" },
  { value: "list", label: "Lists" },
  { value: "inventory", label: "Inventories" },
] as const;

export default function SpaceDetailScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { spaces, userId, authLoading } = useSpaces();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();
  const {
    resources,
    loading,
    refreshing,
    error,
    refreshError,
    busy,
    saveResource,
    removeResource,
  } = useSpaceResources(spaceId);

  const [editor, setEditor] = useState<ResourceEditor | null>(null);
  const [deletingResource, setDeletingResource] = useState<SpaceResource | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("default");
  const [filter, setFilter] = useState<ResourceFilter>("all");

  const space = spaces.find((item) => item.id === spaceId);
  const SpaceIcon = space?.is_personal ? PersonalIcon : SharedIcon;
  const workspaceDescription = space?.is_personal
    ? "Your private workspace"
    : space
      ? "Shared workspace"
      : "Workspace";

  const sortedResources =
    sortOrder === "default"
      ? resources
      : [...resources].sort((a, b) =>
          sortOrder === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
        );

  const listCount = resources.filter((resource) => resource.type === "list").length;
  const inventoryCount = resources.length - listCount;
  const visibleResources =
    filter === "all"
      ? sortedResources
      : sortedResources.filter((resource) => resource.type === filter);
  const canCreate = !!userId && !!spaceId && !authLoading && !loading && !error && !busy;

  function openCreateDialog(type: ResourceType) {
    setNameError(null);
    setEditor({ mode: "create", type, name: "" });
  }

  function startRename(resource: SpaceResource) {
    setNameError(null);
    setEditor({ mode: "rename", resource, name: resource.name });
  }

  async function saveEditor() {
    if (!editor || busy) return;

    const name = editor.name.trim();
    if (!name) {
      setNameError("Name cannot be blank");
      return;
    }

    setNameError(null);

    try {
      await saveResource(editor.mode === "create" ? editor.type : editor.resource, name);
      setEditor(null);
    } catch (error) {
      setNameError(error instanceof Error ? error.message : "Could not save resource");
    }
  }

  function confirmDeleteResource(resource: SpaceResource) {
    setDeleteError(null);
    setDeletingResource(resource);
  }

  async function handleDeleteResource() {
    if (!deletingResource || busy) return;

    setDeleteError(null);

    try {
      await removeResource(deletingResource);
      setDeletingResource(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete resource");
    }
  }

  useScreenActions([
    {
      id: "create-list",
      label: "New List",
      enabled: canCreate,
      onPress: () => openCreateDialog("list"),
    },
    {
      id: "create-inventory",
      label: "New Inventory",
      enabled: canCreate,
      onPress: () => openCreateDialog("inventory"),
    },
    { id: "create-folder", label: "New Folder", enabled: false },
  ]);

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <CollapsibleTopBar
        leading={<SpaceBackButton />}
        icon={<SpaceIcon width={26} height={26} color={colors.secondary} />}
        title={space?.name ?? "Space"}
        summary={workspaceDescription}
        connection={userId ? { refreshing, refreshError, ready: !loading && !error } : undefined}
        animatedStyle={compactHeaderStyle}
      />

      <NameDialog
        visible={editor !== null}
        title={
          editor?.mode === "rename"
            ? `Rename ${editor.resource.type}`
            : `New ${editor?.type ?? "resource"}`
        }
        value={editor?.name ?? ""}
        confirmLabel={editor?.mode === "rename" ? "Save" : "Create"}
        busy={busy}
        error={nameError}
        onChangeText={(name) => setEditor((current) => (current ? { ...current, name } : null))}
        onConfirm={saveEditor}
        onClose={() => setEditor(null)}
      />

      <MessageDialog
        visible={deletingResource !== null}
        title={`Delete ${deletingResource?.type ?? "resource"}?`}
        message={`"${deletingResource?.name ?? ""}" and all its items will be permanently deleted.`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        error={deleteError}
        onConfirm={handleDeleteResource}
        onClose={() => setDeletingResource(null)}
      />

      <Animated.ScrollView
        style={styles.resources}
        contentContainerStyle={sharedStyles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <ResourceHeader
          icon={<SpaceIcon width={26} height={26} color={colors.secondary} />}
          spaceName={workspaceDescription}
          title={space?.name ?? "Space"}
          onLayout={handleHeaderLayout}
        />

        {authLoading || loading ? (
          <LoadingIndicator />
        ) : !userId ? (
          <Link href="/sign-in" style={sharedStyles.actionText}>
            Sign in to access your workspace.
          </Link>
        ) : error ? (
          <Text style={sharedStyles.errorText}>{error}</Text>
        ) : (
          <>
            <View style={styles.summary}>
              <StatCard
                label="Lists"
                value={listCount}
                icon={<ListIcon width={26} height={26} color={colors.primary} />}
                backgroundColor={colors.listSurface}
                borderColor={colors.listBorder}
              />
              <StatCard
                label="Inventories"
                value={inventoryCount}
                icon={<InventoryIcon width={26} height={26} color={colors.inventory} />}
                backgroundColor={colors.inventorySurface}
                borderColor={colors.inventoryBorder}
              />
            </View>

            <View style={styles.section}>
              <View style={sharedStyles.rowBetween}>
                <View style={styles.sectionHeading}>
                  <Text style={sharedStyles.sectionTitle}>Resources</Text>
                  <Text style={sharedStyles.caption}>{visibleResources.length}</Text>
                </View>
                <DropdownMenu
                  trigger={<SortIcon width={24} height={24} color={colors.muted} />}
                  actions={[
                    { label: "Default", onPress: () => setSortOrder("default") },
                    { label: "Name: A-Z", onPress: () => setSortOrder("asc") },
                    { label: "Name: Z-A", onPress: () => setSortOrder("desc") },
                  ]}
                />
              </View>

              <View style={styles.filters}>
                {RESOURCE_FILTERS.map(({ value, label }) => {
                  const selected = filter === value;

                  return (
                    <Pressable
                      key={value}
                      onPress={() => setFilter(value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[styles.filter, selected && styles.selectedFilter]}
                    >
                      <Text style={[sharedStyles.caption, selected && styles.selectedFilterText]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {visibleResources.length === 0 ? (
                <EmptyState
                  title={
                    filter === "list"
                      ? "No lists yet"
                      : filter === "inventory"
                        ? "No inventories yet"
                        : "Nothing here yet"
                  }
                  hint={
                    filter === "inventory"
                      ? "Create your first inventory"
                      : "Create your first list"
                  }
                  onPress={
                    canCreate
                      ? () => openCreateDialog(filter === "inventory" ? "inventory" : "list")
                      : undefined
                  }
                />
              ) : (
                visibleResources.map((resource) => (
                  <ResourceCard
                    key={`${resource.type}:${resource.id}`}
                    resource={resource}
                    disabled={busy}
                    onRename={() => startRename(resource)}
                    onDelete={() => confirmDeleteResource(resource)}
                  />
                ))
              )}
            </View>
          </>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  resources: {
    flex: 1,
  },
  summary: {
    ...sharedStyles.row,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeading: {
    ...sharedStyles.row,
    gap: spacing.sm,
  },
  filters: {
    ...sharedStyles.row,
    gap: spacing.sm,
    marginBottom: spacing.sm,
    flexWrap: "wrap",
  },
  filter: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 36,
    justifyContent: "center",
  },
  selectedFilter: {
    backgroundColor: colors.selection,
    borderColor: colors.borderCool,
  },
  selectedFilterText: {
    color: colors.secondary,
    fontWeight: "600",
  },
});
