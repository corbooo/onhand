import LoadError from "@/components/ui/LoadError";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View, type ScrollView } from "react-native";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, useLocalSearchParams } from "expo-router";

import { InventoryIcon, ListIcon, PersonalIcon, SettingsIcon, SharedIcon, SortIcon } from "@/icons";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import DropdownMenu from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import NameDialog from "@/components/dialogs/NameDialog";
import ResourceCard from "@/features/spaces/components/ResourceCard";
import ResourceHelp from "@/components/ui/ResourceHelp";
import SortableGroup from "@/components/ui/SortableGroup";

import SectionHeading from "@/components/ui/SectionHeading";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import { usePreferences } from "@/context/PreferencesContext";
import { ReorderProvider } from "@/context/ReorderContext";
import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { useSpaceResources } from "@/features/spaces/hooks/useSpaceResources";
import type { ResourceType, SpaceResource } from "@/features/spaces/api";
import { useConfirmation } from "@/hooks/useConfirmation";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SortOrder = "custom" | "asc" | "desc";
type ResourceFilter = "all" | ResourceType;
type ResourceEditor = { name: string } & ({ mode: "create"; type: ResourceType } | { mode: "rename"; resource: SpaceResource });

const RESOURCE_FILTERS = [
  { value: "all", label: "All" },
  { value: "list", label: "Lists" },
  { value: "inventory", label: "Inventories" },
] as const;

function getResourceKey(resource: SpaceResource) {
  return `${resource.type}:${resource.id}`;
}

export default function SpaceDetailScreen() {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { spaces, userId, authLoading } = useSpaces();
  const { resourceLayout } = usePreferences();
  const scrollRef = useAnimatedRef<ScrollView>();
  const { handleScroll, handleHeaderLayout, collapseProgress } = useCollapsibleTopBar();
  const { resources, refresh, loading, refreshing, error, refreshError, busy, mutating, saveResource, reorderResources, removeResource } =
    useSpaceResources(spaceId);
  const pins = usePinnedResources();

  const [editor, setEditor] = useState<ResourceEditor | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("custom");
  const [filter, setFilter] = useState<ResourceFilter>("all");
  const [reorderError, setReorderError] = useState<string | null>(null);

  const deletion = useConfirmation<SpaceResource>(busy, removeResource, "Could not delete resource");

  const space = spaces.find((item) => item.id === spaceId);
  const SpaceIcon = space?.is_personal ? PersonalIcon : SharedIcon;
  const workspaceDescription = !space ? "Space" : space.is_personal ? "Personal space" : "Shared space";
  const sortedResources =
    sortOrder === "custom"
      ? resources
      : [...resources].sort((a, b) => (sortOrder === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));

  const canCreate = !!userId && !!spaceId && !authLoading && !loading && !error && !busy;
  const visibleResources = filter === "all" ? sortedResources : sortedResources.filter((resource) => resource.type === filter);

  const splitLayout = resourceLayout !== "stacked" && filter === "all";

  const resourceColumns: ResourceType[] = resourceLayout === "inventories-left" ? ["inventory", "list"] : ["list", "inventory"];

  function renderResource(resource: SpaceResource, compact = false, reorderable = false) {
    return (
      <ResourceCard
        key={`${resource.type}:${resource.id}`}
        resource={resource}
        disabled={busy}
        compact={compact}
        reorderable={reorderable}
        showIcon={false}
        onRename={() => openResourceEditor(resource)}
        onDelete={() => deletion.open(resource)}
      />
    );
  }

  function renderResourceGroups(items: SpaceResource[], compact = false) {
    return [true, false].map((pinned) => {
      const group = items.filter((resource) => pins.isPinned(resource) === pinned);

      if (group.length === 0) return null;

      const reorderable = sortOrder === "custom" && group.length > 1;

      return (
        <View key={pinned ? "pinned" : "unpinned"} style={sharedStyles.section}>
          {reorderable ? (
            <SortableGroup
              data={group}
              scrollRef={scrollRef}
              gap={spacing.sm}
              disabled={busy || pins.busy}
              holdToReorder
              keyExtractor={getResourceKey}
              onReorder={handleReorder}
              renderItem={(resource) => renderResource(resource, compact, true)}
            />
          ) : (
            group.map((resource) => renderResource(resource, compact))
          )}
        </View>
      );
    });
  }

  function openResourceEditor(target: ResourceType | SpaceResource) {
    if (busy) return;

    setNameError(null);
    setEditor(typeof target === "string" ? { mode: "create", type: target, name: "" } : { mode: "rename", resource: target, name: target.name });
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

  async function handleReorder(items: SpaceResource[]) {
    if (busy || pins.busy) return;

    setReorderError(null);

    const keys = new Set(items.map(getResourceKey));

    if (resources.filter((resource) => keys.has(getResourceKey(resource))).length !== items.length) {
      setReorderError("Resources have changed. Please try again.");
      refresh();
      return;
    }

    let index = 0;

    const updated = resources.map((resource) => (keys.has(getResourceKey(resource)) ? items[index++] : resource));

    try {
      await reorderResources(updated);
    } catch (error) {
      setReorderError(error instanceof Error ? error.message : "Could not save resource order");

      refresh();
    }
  }

  useScreenActions([
    { id: "create-list", label: "New List", enabled: canCreate, onPress: () => openResourceEditor("list") },
    { id: "create-inventory", label: "New Inventory", enabled: canCreate, onPress: () => openResourceEditor("inventory") },
    { id: "create-folder", label: "New Folder", enabled: false },
  ]);

  return (
    <ReorderProvider>
      <SafeAreaView style={sharedStyles.screen}>
        <CollapsibleTopBar
          leading={<SpaceBackButton />}
          icon={<SpaceIcon width={26} height={26} color={colors.secondary} />}
          title={space?.name ?? "Space"}
          summary={workspaceDescription}
          connection={
            userId
              ? {
                  refreshing: refreshing || pins.refreshing,
                  refreshError: refreshError ?? pins.refreshError,
                  error: error ?? pins.error,
                  editingDisabled: !!(error || refreshError),
                  ready: !loading && !pins.loading,
                }
              : undefined
          }
          collapseProgress={collapseProgress}
          trailing={
            userId && space && !space.is_personal ? (
              <Link href={{ pathname: "/spaces/[spaceId]/manage", params: { spaceId } }} asChild>
                <Pressable style={styles.manageButton}>
                  <SettingsIcon width={24} height={24} color={colors.secondary} />
                </Pressable>
              </Link>
            ) : undefined
          }
        />

        <NameDialog
          visible={editor !== null}
          title={editor?.mode === "rename" ? `Rename ${editor.resource.type}` : `New ${editor?.type ?? "resource"}`}
          value={editor?.name ?? ""}
          confirmLabel={editor?.mode === "rename" ? "Save" : "Create"}
          busy={mutating}
          disabled={!canCreate}
          error={nameError}
          onChangeText={(name) => setEditor((current) => (current ? { ...current, name } : null))}
          onConfirm={saveEditor}
          onClose={() => setEditor(null)}
        />

        <MessageDialog
          visible={deletion.target !== null}
          title={`Delete ${deletion.target?.type ?? "resource"}?`}
          message={`"${deletion.target?.name ?? ""}" and all its items will be permanently deleted.`}
          confirmLabel="Delete"
          destructive
          busy={mutating}
          disabled={!canCreate}
          error={deletion.error}
          onConfirm={deletion.confirm}
          onClose={deletion.close}
        />

        <Animated.ScrollView
          style={sharedStyles.flexOne}
          contentContainerStyle={sharedStyles.scrollContent}
          onScroll={handleScroll}
          ref={scrollRef}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero} onLayout={handleHeaderLayout}>
            <SpaceIcon width={42} height={42} color={colors.secondary} />
            <View style={sharedStyles.itemDetails}>
              {space && !space.is_personal && <Text style={sharedStyles.resourceLabel}>{workspaceDescription}</Text>}
              <Text style={sharedStyles.title} numberOfLines={3}>
                {space?.name ?? "Resources"}
              </Text>
              {userId && !authLoading && !loading && !error && (
                <View style={styles.counts}>
                  {RESOURCE_FILTERS.map(({ value }) => {
                    if (value === "all") return null;
                    const count = resources.filter((resource) => resource.type === value).length;
                    const Icon = value === "list" ? ListIcon : InventoryIcon;
                    return (
                      <View key={value} style={styles.metric}>
                        <Icon width={17} height={17} color={value === "list" ? colors.primary : colors.inventory} />
                        <Text style={styles.count}>{count}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
          {authLoading || loading ? (
            <LoadingIndicator />
          ) : !userId ? (
            <Link href="/sign-in" style={sharedStyles.actionText}>
              Sign in to access your workspace.
            </Link>
          ) : error ? (
            <LoadError error={error} retry={refresh} />
          ) : (
            <>
              <View style={sharedStyles.section}>
                <SectionHeading
                  title="Resources"
                  action={
                    <View style={sharedStyles.rowSmall}>
                      <ResourceHelp resourceType="space" />

                      <DropdownMenu
                        trigger={<SortIcon width={24} height={24} color={colors.muted} />}
                        actions={[
                          { label: "Custom", onPress: () => setSortOrder("custom") },
                          { label: "Name: A-Z", onPress: () => setSortOrder("asc") },
                          { label: "Name: Z-A", onPress: () => setSortOrder("desc") },
                        ]}
                      />
                    </View>
                  }
                />

                <View style={styles.filters}>
                  {RESOURCE_FILTERS.map(({ value, label }) => {
                    const selected = filter === value;

                    return (
                      <Pressable key={value} onPress={() => setFilter(value)} style={[styles.filter, selected && styles.selectedFilter]}>
                        <Text style={[sharedStyles.caption, selected && styles.selectedFilterText]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {pins.message && <Text style={sharedStyles.errorText}>{pins.message}</Text>}
                {reorderError && <Text style={sharedStyles.errorText}>{reorderError}</Text>}

                {visibleResources.length === 0 ? (
                  <EmptyState
                    title={filter === "list" ? "No lists yet" : filter === "inventory" ? "No inventories yet" : "Nothing here yet"}
                    hint={filter === "inventory" ? "Create your first inventory" : "Create your first list"}
                    onPress={canCreate ? () => openResourceEditor(filter === "inventory" ? "inventory" : "list") : undefined}
                  />
                ) : splitLayout ? (
                  <View style={styles.resourceColumns}>
                    {resourceColumns.map((type) => {
                      const items = visibleResources.filter((resource) => resource.type === type);

                      return (
                        <View key={type} style={styles.resourceColumn}>
                          <View style={styles.columnHeading}>
                            {type === "list" ? (
                              <ListIcon width={20} height={20} color={colors.primary} />
                            ) : (
                              <InventoryIcon width={20} height={20} color={colors.inventory} />
                            )}

                            <Text style={[styles.columnTitle, { color: type === "list" ? colors.primary : colors.inventory }]}>
                              {type === "list" ? "Lists" : "Inventories"}
                            </Text>
                          </View>

                          {items.length === 0 ? <Text style={sharedStyles.caption}>Nothing here yet</Text> : renderResourceGroups(items, true)}
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  renderResourceGroups(visibleResources)
                )}
              </View>
            </>
          )}
        </Animated.ScrollView>
      </SafeAreaView>
    </ReorderProvider>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    hero: {
      ...sharedStyles.outlinedCard,
      ...sharedStyles.row,
      gap: spacing.md,
      marginTop: spacing.sm,
      paddingVertical: 20,
      backgroundColor: colors.spaceSurface,
      borderColor: colors.spaceBorder,
      marginBottom: spacing.md,
    },
    counts: { ...sharedStyles.row, flexWrap: "wrap", gap: spacing.md, marginTop: spacing.xs },
    metric: { ...sharedStyles.row, gap: 5 },
    count: { ...sharedStyles.itemTitle, fontSize: 14, fontVariant: ["tabular-nums"] },
    manageButton: {
      ...sharedStyles.iconTarget,
      ...sharedStyles.outline,
      borderRadius: radius.sm,
      backgroundColor: colors.spaceSurface,
      borderColor: colors.spaceBorder,
    },
    filters: { ...sharedStyles.row, gap: spacing.sm, marginBottom: spacing.sm, flexWrap: "wrap" },
    filter: {
      ...sharedStyles.outline,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      ...sharedStyles.row,
      paddingHorizontal: 14,
      paddingVertical: spacing.sm,
      minHeight: 42,
      justifyContent: "center",
    },
    selectedFilter: { backgroundColor: colors.selection, borderColor: colors.borderCool },
    selectedFilterText: { color: colors.secondary, fontWeight: "600" },
    resourceColumns: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
    resourceColumn: { flex: 1, minWidth: 0, gap: 12 },
    columnHeading: { ...sharedStyles.row, gap: spacing.sm, paddingVertical: spacing.xs },
    columnTitle: { flexShrink: 1, ...sharedStyles.itemTitle, fontWeight: "600" },
  }),
);
