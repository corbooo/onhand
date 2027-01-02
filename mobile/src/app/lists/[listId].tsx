import { useState } from "react";
import { Pressable, StyleSheet, Text, View, type ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import MessageDialog from "@/components/dialogs/MessageDialog";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";
import CollapsibleSection from "@/components/ui/CollapsibleSection";
import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import DropdownMenu, { type DropdownAction } from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import LinkedResourceCards from "@/components/ui/LinkedResourceCards";
import LoadError from "@/components/ui/LoadError";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SectionHeading from "@/components/ui/SectionHeading";
import SortableGroup from "@/components/ui/SortableGroup";
import { useScreenActions } from "@/context/MenuContext";
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import { ReorderProvider } from "@/context/ReorderContext";
import ItemDetailsSheet from "@/features/items/components/ItemDetailsSheet";
import ResourceSearch from "@/features/items/components/ResourceSearch";
import ResourceExchangeMenu from "@/features/items/exchange/ResourceExchangeMenu";
import { useItemEditor } from "@/features/items/hooks/useItemEditor";
import { useResourceSearch } from "@/features/items/hooks/useResourceSearch";
import { EMPTY_ITEM_DRAFT, parseItemDraft, toItemDraft } from "@/features/items/utils";
import InventoryTransferDialog from "@/features/lists/components/InventoryTransferDialog";
import ItemDialog from "@/features/lists/components/ItemDialog";
import ListItemRow from "@/features/lists/components/ListItemRow";
import ListProgress from "@/features/lists/components/ListProgress";
import { useFeedback } from "@/components/ui/useFeedback";
import { useList } from "@/features/lists/hooks/useList";
import { useListTransfer } from "@/features/lists/hooks/useListTransfer";
import type { ListItem, ListItemChanges, ListItemSection } from "@/features/lists/types";
import ResourceConnectionDialogs from "@/features/spaces/components/ResourceConnectionDialogs";
import { useResourceAccent } from "@/features/spaces/hooks/useResourceAccent";
import { useResourceConnections } from "@/features/spaces/hooks/useResourceConnections";
import { useConfirmation } from "@/hooks/useConfirmation";
import { AddToInventoryIcon, CheckmarkIcon, LinkIcon, ListIcon, RestoreIcon, SavedIcon } from "@/icons";
import { getErrorMessage } from "@/lib/errors";
import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SectionAction = { section: ListItemSection; action: "restore" | "remove" };

export default function ListScreen() {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { listId } = useLocalSearchParams<{ listId: string }>();
  const accent = useResourceAccent("list", listId);
  const router = useRouter();
  const { handleScroll, handleHeaderLayout, collapseProgress, resetScroll } = useCollapsibleTopBar();
  const scrollRef = useAnimatedRef<ScrollView>();
  const {
    list,
    loading,
    refresh,
    refreshing,
    error,
    refreshError,
    userId,
    busy,
    mutating,
    blocking,
    pendingItemIds,
    createItem,
    importItems,
    updateItem,
    deleteItem,
    transferItems,
    updateLink,
    confirmMatch,
    restoreSection,
    deleteSection,
    reorderItems,
  } = useList(listId);

  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);

  const editor = useItemEditor({
    disabled: busy || !list,
    emptyDraft: EMPTY_ITEM_DRAFT,
    toDraft: toItemDraft,
    parseDraft: parseItemDraft,
    create: createItem,
    update: updateItem,
  });

  const { notify, feedback } = useFeedback();
  const pins = usePinnedResources();

  const removal = useConfirmation<ListItem>(busy || !list, (item) => deleteItem(item.id), "Could not remove item");

  const sectionConfirmation = useConfirmation<SectionAction>(
    busy || !list,
    ({ section, action }) => (action === "restore" ? restoreSection(section) : deleteSection(section)),
    "Could not update items",
  );

  const { searchOpen, openSearch, closeSearch } = useResourceSearch(resetScroll);

  const sectionAction = sectionConfirmation.target;

  const focusedItem = list?.items.find((item) => item.id === focusedItemId) ?? null;

  const activeItems = list?.items.filter((item) => !item.checked && !item.saved_for_later) ?? [];
  const checkedItems = list?.items.filter((item) => item.checked) ?? [];
  const savedItems = list?.items.filter((item) => item.saved_for_later) ?? [];
  const totalItems = activeItems.length + checkedItems.length;
  const linkedInventories = list?.linked_inventories ?? [];
  const transfer = useListTransfer(listId, busy, async (ids, inventoryId, matches) => {
    await transferItems(ids, inventoryId, matches);

    const destination = linkedInventories.find((entry) => entry.id === inventoryId);
    const count = ids.length === 1 ? "1 item" : `${ids.length} items`;

    notify(`${count} moved to ${destination?.name ?? "inventory"}`);
  });
  const connections = useResourceConnections(list, "inventory", linkedInventories, busy, updateLink);

  async function handleItemChange(itemId: string, changes: ListItemChanges) {
    if (!list || blocking || pendingItemIds.has(itemId)) return;

    try {
      await updateItem(itemId, changes);

      if (changes.saved_for_later === true) {
        notify("Saved for later");
      }
    } catch (error) {
      showMessage("Could not update item", getErrorMessage(error, "Unknown error"));
    }
  }

  async function handleReorder(items: ListItem[]) {
    if (!list || busy) return;

    try {
      await reorderItems(items.map((item) => item.id));
    } catch (error) {
      showMessage("Could not save item order", getErrorMessage(error, "Please try again."));
    }
  }

  function showMessage(title: string, message: string) {
    setMessage({ title, message });
  }

  function toggleItem(item: ListItem) {
    return handleItemChange(item.id, item.saved_for_later ? { saved_for_later: false } : { checked: !item.checked });
  }

  function getItemActions(item: ListItem): DropdownAction[] {
    const active = !item.checked && !item.saved_for_later;
    const disabled = blocking || pendingItemIds.has(item.id);

    return [
      {
        label: item.saved_for_later ? "Restore to list" : item.checked ? "Mark as not purchased" : "Mark as purchased",
        icon: active ? (
          <CheckmarkIcon width={20} height={20} color={colors.secondary} />
        ) : (
          <RestoreIcon width={20} height={20} color={colors.muted} />
        ),
        onPress: () => void toggleItem(item),
        disabled,
      },
      ...(active
        ? [
            {
              label: "Save for later",
              icon: <SavedIcon width={20} height={20} color={colors.muted} />,
              onPress: () => void handleItemChange(item.id, { saved_for_later: true }),
              disabled,
            },
          ]
        : []),
      ...(item.checked && linkedInventories.length > 0
        ? [
            {
              label: "Add to inventory",
              icon: <AddToInventoryIcon width={20} height={20} color={colors.inventory} />,
              onPress: () => transfer.open([item]),
              disabled: busy,
            },
          ]
        : []),
    ];
  }

  function renderItem(item: ListItem, index: number) {
    return (
      <ListItemRow
        key={item.id}
        name={item.name}
        quantity={item.quantity}
        unit={item.unit}
        notes={item.notes}
        checked={item.checked}
        divider={index > 0}
        toggleDisabled={blocking || pendingItemIds.has(item.id)}
        reorderable={activeItems.length > 1 && !busy}
        savedForLater={item.saved_for_later}
        onToggle={() => toggleItem(item)}
        onOpen={() => setFocusedItemId(item.id)}
      />
    );
  }

  function renderSection(section: ListItemSection, items: ListItem[]) {
    if (items.length === 0) return null;

    const saved = section === "saved_for_later";
    const hasInventory = linkedInventories.length > 0;

    return (
      <CollapsibleSection
        key={section}
        title={saved ? "Saved for later" : "Checked"}
        count={items.length}
        titleStyle={sharedStyles.sectionTitle}
        defaultExpanded={!saved}
        accentColor={colors.muted}
        icon={saved ? <SavedIcon width={20} height={20} color={colors.folder} /> : <CheckmarkIcon width={20} height={20} color={colors.secondary} />}
        action={
          <View style={sharedStyles.rowSmall}>
            {!saved && (
              <Pressable
                disabled={busy}
                onPress={() => {
                  if (hasInventory) {
                    transfer.open(items);
                  } else {
                    connections.showManager();
                  }
                }}
                style={({ pressed }) => [sharedStyles.rowSmall, { minHeight: 48, opacity: pressed ? 0.6 : 1 }, busy && sharedStyles.disabled]}
              >
                {hasInventory ? (
                  <AddToInventoryIcon width={18} height={18} color={colors.inventory} />
                ) : (
                  <LinkIcon width={18} height={18} color={colors.inventory} />
                )}

                <Text style={[sharedStyles.caption, { color: colors.inventory, fontWeight: "600" }]}>
                  {hasInventory ? "Add to inventory" : "Link inventory"}
                </Text>
              </Pressable>
            )}

            <DropdownMenu
              disabled={busy}
              actions={[
                { label: "Restore all", onPress: () => sectionConfirmation.open({ section, action: "restore" }) },
                { label: "Remove all", destructive: true, onPress: () => sectionConfirmation.open({ section, action: "remove" }) },
              ]}
            />
          </View>
        }
      >
        <View style={sharedStyles.itemGroup}>{items.map(renderItem)}</View>
      </CollapsibleSection>
    );
  }

  useScreenActions(
    list && userId && !loading && !error && !searchOpen
      ? [{ id: "add-item", label: "Add Item", enabled: !busy, onPress: () => editor.open() }, ...connections.actions]
      : [],
    { hideDock: searchOpen },
  );

  const restoringSection = sectionAction?.action === "restore";
  const savedSection = sectionAction?.section === "saved_for_later";
  const sectionName = savedSection ? "saved" : "checked";
  const restoreLabel = savedSection ? "Restore all" : "Restore Checked Items";

  const dialogState = { busy: mutating, disabled: busy || !list };

  const resourceHeader = list && (
    <ResourceHeader
      icon={<ListIcon width={38} height={38} color={accent.color} />}
      spaceName={list.space_name}
      title={list.name}
      resourceType={searchOpen ? undefined : "list"}
      onLayout={searchOpen ? undefined : handleHeaderLayout}
      onSearch={searchOpen ? undefined : openSearch}
    />
  );

  return (
    <ReorderProvider>
      <SafeAreaView style={sharedStyles.screen}>
        <CollapsibleTopBar
          leading={<SpaceBackButton spaceId={list?.space_id} onBack={searchOpen ? closeSearch : undefined} />}
          trailing={
            searchOpen ? (
              <View style={sharedStyles.iconTarget} />
            ) : (
              list && <ResourceExchangeMenu key={list.id} type="list" resource={list} onImport={importItems} disabled={busy} />
            )
          }
          icon={<ListIcon width={26} height={26} color={accent.color} />}
          label={list?.space_name}
          title={searchOpen ? undefined : list?.name}
          connection={
            userId
              ? {
                  refreshing: refreshing || pins.refreshing,
                  refreshError: refreshError ?? pins.refreshError,
                  error: error ?? pins.error,
                  editingDisabled: !!(error || refreshError),
                  ready: !!list && !loading && !pins.loading,
                }
              : undefined
          }
          collapseProgress={collapseProgress}
        />

        <ItemDetailsSheet
          item={focusedItem}
          resourceType="list"
          status={focusedItem?.saved_for_later ? "Saved for later" : focusedItem?.checked ? "Purchased" : undefined}
          actions={focusedItem ? getItemActions(focusedItem) : []}
          disabled={busy || !list}
          onClose={() => setFocusedItemId(null)}
          onEdit={() => focusedItem && editor.open(focusedItem)}
          onRemove={() => focusedItem && removal.open(focusedItem)}
        />

        <MessageDialog visible={message !== null} title={message?.title ?? ""} message={message?.message ?? ""} onClose={() => setMessage(null)} />

        <MessageDialog
          visible={removal.target !== null}
          title="Remove item?"
          message={`Remove "${removal.target?.name ?? ""}" from this list?`}
          confirmLabel="Remove"
          destructive
          {...dialogState}
          error={removal.error}
          onConfirm={removal.confirm}
          onClose={removal.close}
        />

        <MessageDialog
          visible={sectionAction !== null}
          title={restoringSection ? `${restoreLabel} items?` : `Remove ${sectionName} items?`}
          message={
            restoringSection
              ? `All ${sectionName} items will be returned to the active list.`
              : `All ${sectionName} items will be permanently removed from this list.`
          }
          confirmLabel={restoringSection ? restoreLabel : "Remove"}
          destructive={sectionAction?.action === "remove"}
          {...dialogState}
          error={sectionConfirmation.error}
          onConfirm={sectionConfirmation.confirm}
          onClose={sectionConfirmation.close}
        />

        {list && (
          <ResourceConnectionDialogs resourceId={list.id} resourceType="list" connections={connections} {...dialogState} onMatch={confirmMatch} />
        )}

        {transfer.items && <InventoryTransferDialog transfer={transfer} inventories={linkedInventories} disabled={busy || !list} />}

        {editor.draft && (
          <ItemDialog
            visible
            title={editor.itemId ? "Edit item" : "Add item"}
            draft={editor.draft}
            suggestionScope={!editor.itemId && list && linkedInventories.length > 0 ? { resourceType: "list", resourceId: list.id } : undefined}
            confirmLabel={editor.itemId ? "Save" : "Add"}
            {...dialogState}
            error={editor.error}
            onChange={editor.changeDraft}
            onConfirm={editor.save}
            onClose={editor.close}
          />
        )}

        {loading ? (
          <LoadingIndicator />
        ) : error ? (
          <LoadError error={error} retry={refresh} />
        ) : !userId ? (
          <Text style={[sharedStyles.subtitle, styles.subtitle]}>Sign in to view this list.</Text>
        ) : !list ? (
          <Text style={[sharedStyles.subtitle, styles.subtitle]}>List not found.</Text>
        ) : searchOpen ? (
          <ResourceSearch
            header={resourceHeader}
            entries={list.items.map((item) => ({
              item,
              context: item.saved_for_later ? "Saved for later" : item.checked ? "Checked" : "Remaining",
              action: {
                label: item.saved_for_later ? "Restore" : item.checked ? "Uncheck" : "Check off",
                disabled: blocking || pendingItemIds.has(item.id),
                onPress: () => void toggleItem(item),
              },
            }))}
            onSelect={setFocusedItemId}
            onAdd={busy ? undefined : (name) => editor.open(name)}
          />
        ) : (
          <Animated.ScrollView
            ref={scrollRef}
            style={sharedStyles.flexOne}
            contentContainerStyle={sharedStyles.scrollContent}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {pins.message && <Text style={sharedStyles.errorText}>{pins.message}</Text>}

            {resourceHeader}

            <View style={sharedStyles.resourceSection}>
              <ListProgress accent={accent} remaining={activeItems.length} checked={checkedItems.length} />

              <LinkedResourceCards
                resources={linkedInventories}
                onPress={(id) => router.replace({ pathname: "/inventories/[inventoryId]", params: { inventoryId: id } })}
              />
            </View>

            {list.items.length === 0 ? (
              <EmptyState title="Nothing here yet" hint="Add your first item" onPress={!busy ? () => editor.open() : undefined} />
            ) : (
              <View style={styles.itemSections}>
                {activeItems.length > 0 && <SectionHeading title="Remaining" count={activeItems.length} />}

                {activeItems.length > 0 ? (
                  <View style={[sharedStyles.itemGroup, styles.activeGroup]}>
                    <SortableGroup
                      data={activeItems}
                      scrollRef={scrollRef}
                      disabled={busy}
                      holdToReorder
                      onReorder={handleReorder}
                      renderItem={renderItem}
                    />
                  </View>
                ) : (
                  <View style={styles.allChecked}>
                    {checkedItems.length > 0 && <CheckmarkIcon width={24} height={24} color={colors.secondary} />}

                    <Text style={sharedStyles.subtitle}>{totalItems === 0 ? "No active items." : "No remaining items."}</Text>
                  </View>
                )}

                {renderSection("checked", checkedItems)}

                {renderSection("saved_for_later", savedItems)}
              </View>
            )}
          </Animated.ScrollView>
        )}

        {feedback}
      </SafeAreaView>
    </ReorderProvider>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    subtitle: { marginTop: spacing.xs },
    itemSections: { gap: spacing.md },
    activeGroup: { ...sharedStyles.outline, borderColor: colors.listBorder },
    allChecked: { alignItems: "center", paddingVertical: spacing.lg, gap: spacing.sm },
  }),
);
