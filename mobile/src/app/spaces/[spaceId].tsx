import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, Stack, useLocalSearchParams } from "expo-router";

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
import PageHeader from "@/components/ui/PageHeader";
import ResourceCard from "@/components/spaces/ResourceCard";

import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { useSpaces } from "@/features/spaces/hooks/useSpaces";

import type { ResourceType, SpaceResource } from "@/features/spaces/api";
import { useSpaceResources } from "@/features/spaces/hooks/useSpaceResources";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SortOrder = "default" | "asc" | "desc";

type ResourceEditor = { name: string } & (
  { mode: "create"; type: ResourceType } | { mode: "rename"; resource: SpaceResource }
);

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
    removeResource
  } = useSpaceResources(spaceId);

  const [editor, setEditor] = useState<ResourceEditor | null>(null);
  const [deletingResource, setDeletingResource] = useState<SpaceResource | null>(null);

  const [nameError, setNameError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [sortOrder, setSortOrder] = useState<SortOrder>("default");

  const space = spaces.find((item) => item.id === spaceId);
  const SpaceIcon = space?.is_personal ? PersonalIcon : SharedIcon;

  const sortedResources =
    sortOrder === "default"
      ? resources
      : [...resources].sort((a, b) =>
          sortOrder === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
        );

  function openCreateDialog(type: ResourceType) {
    setNameError(null);
    setEditor({ mode: "create", type, name: "" });
  }

  function startRename(resource: SpaceResource) {
    setNameError(null);
    setEditor({
      mode: "rename",
      resource,
      name: resource.name,
    });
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

  const canCreate = !!userId && !!spaceId && !authLoading && !loading && !error && !busy;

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
    {
      id: "create-folder",
      label: "New Folder",
      enabled: false,
    },
  ]);

  const workspaceDescription = space?.is_personal
    ? "Your private workspace"
    : space
      ? "Shared workspace"
      : "Workspace";

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      {refreshing && !loading && (
        <Text style={sharedStyles.caption}>
          Connecting...
        </Text>
      )}

      {refreshError && (
        <Text style={sharedStyles.caption}>
          Showing saved data
        </Text>
      )}

      <CollapsibleTopBar
        leading={<SpaceBackButton />}
        icon={<SpaceIcon width={26} height={26} color={colors.secondary} />}
        title={space?.name ?? "Space"}
        summary={workspaceDescription}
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
        <PageHeader
          title={space?.name ?? "Space"}
          subtitle={workspaceDescription}
          icon={<SpaceIcon width={40} height={40} color={colors.secondary} />}
          onLayout={handleHeaderLayout}
        />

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
            onPress={busy ? undefined : () => openCreateDialog("list")}
          />
        ) : (
          <View style={styles.resourceCards}>
            {sortedResources.map((resource) => (
              <ResourceCard
                key={`${resource.type}:${resource.id}`}
                resource={resource}
                disabled={busy}
                onRename={() => startRename(resource)}
                onDelete={() => confirmDeleteResource(resource)}
              />
            ))}
          </View>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    marginBottom: spacing.md,
  },
  subtitle: {
    marginTop: spacing.sm,
  },
  resources: {
    flex: 1,
  },
  resourceCards: {
    gap: spacing.md,
  },
  explore: {
    marginTop: spacing.md,
  },
});
