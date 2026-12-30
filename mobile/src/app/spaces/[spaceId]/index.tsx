import LoadError from "@/components/ui/LoadError";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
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

import SectionHeading from "@/components/ui/SectionHeading";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { useSpaceResources } from "@/features/spaces/hooks/useSpaceResources";
import type { ResourceType, SpaceResource } from "@/features/spaces/api";
import { useConfirmation } from "@/hooks/useConfirmation";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SortOrder = "default" | "asc" | "desc";
type ResourceFilter = "all" | ResourceType;
type ResourceEditor = { name: string } & ({ mode: "create"; type: ResourceType } | { mode: "rename"; resource: SpaceResource });

const RESOURCE_FILTERS = [
  { value: "all", label: "All" },
  { value: "list", label: "Lists" },
  { value: "inventory", label: "Inventories" },
] as const;

export default function SpaceDetailScreen() {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { spaces, userId, authLoading } = useSpaces();
  const { resourceLayout } = usePreferences();
  const { handleScroll, handleHeaderLayout, collapseProgress } = useCollapsibleTopBar();
  const { resources, refresh, loading, refreshing, error, refreshError, busy, mutating, saveResource, removeResource } = useSpaceResources(spaceId);
  const pins = usePinnedResources();

  const [editor, setEditor] = useState<ResourceEditor | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("default");
  const [filter, setFilter] = useState<ResourceFilter>("all");

  const deletion = useConfirmation<SpaceResource>(busy, removeResource, "Could not delete resource");

  const space = spaces.find((item) => item.id === spaceId);
  const SpaceIcon = space?.is_personal ? PersonalIcon : SharedIcon;
  const workspaceDescription = !space ? "Space" : space.is_personal ? "Personal space" : "Shared space";
  const sortedResources =
    sortOrder === "default"
      ? resources
      : [...resources].sort((a, b) => (sortOrder === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));

  const canCreate = !!userId && !!spaceId && !authLoading && !loading && !error && !busy;
  const filteredResources = filter === "all" ? sortedResources : sortedResources.filter((resource) => resource.type === filter);
  const visibleResources = [...filteredResources.filter(pins.isPinned), ...filteredResources.filter((resource) => !pins.isPinned(resource))];

  const splitLayout = resourceLayout !== "stacked" && filter === "all";

  const resourceColumns: ResourceType[] = resourceLayout === "inventories-left" ? ["inventory", "list"] : ["list", "inventory"];

  function renderResource(resource: SpaceResource, compact = false) {
    return (
      <ResourceCard
        key={`${resource.type}:${resource.id}`}
        resource={resource}
        compact={compact}
        disabled={busy}
        onRename={() => openResourceEditor(resource)}
        onDelete={() => deletion.open(resource)}
      />
    );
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

  useScreenActions([
    { id: "create-list", label: "New List", enabled: canCreate, onPress: () => openResourceEditor("list") },
    { id: "create-inventory", label: "New Inventory", enabled: canCreate, onPress: () => openResourceEditor("inventory") },
    { id: "create-folder", label: "New Folder", enabled: false },
  ]);

  return (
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
                  <DropdownMenu
                    trigger={<SortIcon width={24} height={24} color={colors.muted} />}
                    actions={[
                      { label: "Default", onPress: () => setSortOrder("default") },
                      { label: "Name: A-Z", onPress: () => setSortOrder("asc") },
                      { label: "Name: Z-A", onPress: () => setSortOrder("desc") },
                    ]}
                  />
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

                        {items.length === 0 ? (
                          <Text style={sharedStyles.caption}>Nothing here yet</Text>
                        ) : (
                          items.map((resource) => renderResource(resource, true))
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : (
                visibleResources.map((resource) => renderResource(resource))
              )}
            </View>
          </>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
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
