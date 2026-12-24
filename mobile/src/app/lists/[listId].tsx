import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";

import { AddToInventoryIcon, CheckmarkIcon, ListIcon, SavedIcon } from "@/icons";

import CollapsibleSection from "@/components/ui/CollapsibleSection";
import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import DropdownMenu from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import ItemDialog from "@/features/lists/components/ItemDialog";
import LinkedResourceCard from "@/components/ui/LinkedResourceCard";
import ListItemRow from "@/features/lists/components/ListItemRow";
import ListProgress from "@/features/lists/components/ListProgress";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SectionHeading from "@/components/ui/SectionHeading";
import SelectionDialog from "@/components/dialogs/SelectionDialog";
import SortableGroup from "@/components/ui/SortableGroup";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { useList } from "@/features/lists/hooks/useList";
import type { ItemDraft } from "@/features/items/types";
import { EMPTY_ITEM_DRAFT, parseItemDraft, toItemDraft, getChanges } from "@/features/items/utils";
import type { ListItem, ListItemChanges, ListItemSection } from "@/features/lists/types";
import { useConfirmation } from "@/hooks/useConfirmation";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type ItemEditor = {
  itemId?: string;
  draft: ItemDraft;
  initialDraft: ItemDraft;
};

type SectionAction = {
  section: ListItemSection;
  action: "restore" | "remove";
};

export default function ListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const router = useRouter();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();
  const scrollRef = useAnimatedRef<ScrollView>();
  const {
    list,
    loading,
    refreshing,
    error,
    refreshError,
    userId,
    busy,
    mutating,
    blocking,
    pendingItemIds,
    createItem,
    updateItem,
    deleteItem,
    transferItems,
    restoreSection,
    deleteSection,
    reorderItems,
  } = useList(listId);

  const [editor, setEditor] = useState<ItemEditor | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [transferringItems, setTransferringItems] = useState<ListItem[] | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);

  const removal = useConfirmation<ListItem>(busy || !list, (item) => deleteItem(item.id), "Could not remove item");

  const sectionConfirmation = useConfirmation<SectionAction>(
    busy || !list,
    ({ section, action }) => (action === "restore" ? restoreSection(section) : deleteSection(section)),
    "Could not update items",
  );

  const sectionAction = sectionConfirmation.target;

  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);

  const activeItems = list?.items.filter((item) => !item.checked && !item.saved_for_later) ?? [];
  const checkedItems = list?.items.filter((item) => item.checked) ?? [];
  const savedItems = list?.items.filter((item) => item.saved_for_later) ?? [];
  const totalItems = activeItems.length + checkedItems.length;
  const linkedInventories = list?.linked_inventories ?? [];

  function openItemEditor(item?: ListItem) {
    if (busy) return;

    const draft = item ? toItemDraft(item) : EMPTY_ITEM_DRAFT;

    setFormError(null);
    setEditor({
      itemId: item?.id,
      draft,
      initialDraft: draft,
    });
  }

  async function saveItem() {
    if (!editor || !list || busy) return;

    setFormError(null);

    try {
      const input = parseItemDraft(editor.draft);

      if (editor.itemId) {
        const original = parseItemDraft(editor.initialDraft);
        const changes = getChanges(original, input);

        if (Object.keys(changes).length === 0) {
          setEditor(null);
          return;
        }

        const request = updateItem(editor.itemId, changes);

        setEditor(null);
        await request;
      } else {
        const request = createItem(input, editor.draft.catalogId);

        setEditor(null);
        await request;
      }
    } catch (error) {
      setEditor(editor);
      setFormError(getErrorMessage(error, "Could not save item"));
    }
  }

  async function handleItemChange(itemId: string, changes: ListItemChanges) {
    if (!list || blocking || pendingItemIds.has(itemId)) return;

    try {
      await updateItem(itemId, changes);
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

  function openTransferDialog(items: ListItem[]) {
    if (busy || items.length === 0) return;

    setTransferError(null);
    setTransferringItems(items);
  }

  async function handleTransfer(inventoryId: string) {
    if (!transferringItems || busy) return;

    setTransferError(null);

    try {
      await transferItems(
        transferringItems.map((item) => item.id),
        inventoryId,
      );

      setTransferringItems(null);
    } catch (error) {
      setTransferError(getErrorMessage(error, "Could not transfer items"));
    }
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
        divider={index > 0 && !item.checked && !item.saved_for_later}
        toggleDisabled={blocking || pendingItemIds.has(item.id)}
        disabled={busy}
        savedForLater={item.saved_for_later}
        onToggle={() =>
          handleItemChange(item.id, item.saved_for_later ? { saved_for_later: false } : { checked: !item.checked })
        }
        onSaveForLater={() => handleItemChange(item.id, { saved_for_later: true })}
        onEdit={() => openItemEditor(item)}
        onRemove={() => removal.open(item)}
        onTransfer={item.checked && linkedInventories.length > 0 ? () => openTransferDialog([item]) : undefined}
      />
    );
  }

  function renderSection(section: ListItemSection, items: ListItem[]) {
    if (items.length === 0) return null;

    const saved = section === "saved_for_later";

    return (
      <CollapsibleSection
        key={section}
        title={`${saved ? "Saved for later" : "Checked"} (${items.length})`}
        defaultExpanded={!saved}
        headerStyle={saved ? undefined : styles.checkedHeader}
        icon={
          saved ? (
            <SavedIcon width={18} height={18} color={colors.muted} />
          ) : (
            <CheckmarkIcon width={18} height={18} color={colors.secondary} />
          )
        }
        action={
          <DropdownMenu
            disabled={busy}
            actions={[
              ...(!saved && linkedInventories.length > 0
                ? [
                    {
                      label: "Add all to inventory",
                      icon: <AddToInventoryIcon width={20} height={20} color={colors.inventory} />,
                      onPress: () => openTransferDialog(items),
                    },
                  ]
                : []),
              {
                label: saved ? "Restore all" : "Uncheck all",
                onPress: () => sectionConfirmation.open({ section, action: "restore" }),
              },
              {
                label: "Remove all",
                destructive: true,
                onPress: () => sectionConfirmation.open({ section, action: "remove" }),
              },
            ]}
          />
        }
      >
        <View style={styles.secondaryGroup}>{items.map(renderItem)}</View>
      </CollapsibleSection>
    );
  }

  useScreenActions([
    {
      id: "add-item",
      label: "Add Item",
      enabled: !!list && !!userId && !loading && !error && !busy,
      onPress: () => openItemEditor(),
    },
  ]);

  const restoringSection = sectionAction?.action === "restore";
  const savedSection = sectionAction?.section === "saved_for_later";
  const sectionName = savedSection ? "saved" : "checked";
  const restoreLabel = savedSection ? "Restore all" : "Uncheck all";

  const dialogState = {
    busy: mutating,
    disabled: busy || !list,
  };

  const transferSubject =
    transferringItems?.length === 1
      ? `"${transferringItems[0].name}"`
      : `${transferringItems?.length ?? 0} checked items`;

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <CollapsibleTopBar
        leading={<SpaceBackButton spaceId={list?.space_id} />}
        icon={<ListIcon width={26} height={26} color={colors.primary} />}
        label={list?.space_name}
        title={list?.name}
        connection={
          userId
            ? {
                refreshing,
                refreshError,
                ready: !!list && !loading && !error,
              }
            : undefined
        }
        animatedStyle={compactHeaderStyle}
      />

      <MessageDialog
        visible={message !== null}
        title={message?.title ?? ""}
        message={message?.message ?? ""}
        onClose={() => setMessage(null)}
      />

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

      <SelectionDialog
        visible={transferringItems !== null}
        title="Add to inventory"
        description={`Transfer ${transferSubject} to an inventory and remove the transferred items from this list.${
          transferringItems?.some((item) => item.notes)
            ? " When restocking existing items, their current notes are kept instead."
            : ""
        }`}
        options={linkedInventories.map((inventory) => ({
          id: inventory.id,
          label: inventory.name,
        }))}
        {...dialogState}
        error={transferError}
        onSelect={(id) => void handleTransfer(id)}
        onClose={() => setTransferringItems(null)}
      />

      {editor && (
        <ItemDialog
          visible
          title={editor.itemId ? "Edit item" : "Add item"}
          draft={editor.draft}
          suggestionScope={
            !editor.itemId && list && linkedInventories.length > 0
              ? { resourceType: "list", resourceId: list.id }
              : undefined
          }
          confirmLabel={editor.itemId ? "Save" : "Add"}
          {...dialogState}
          error={formError}
          onChange={(draft) => setEditor((current) => (current ? { ...current, draft } : null))}
          onConfirm={saveItem}
          onClose={() => setEditor(null)}
        />
      )}

      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <Text style={[sharedStyles.subtitle, styles.subtitle]}>Error: {error}</Text>
      ) : !userId ? (
        <Text style={[sharedStyles.subtitle, styles.subtitle]}>Sign in to view this list.</Text>
      ) : !list ? (
        <Text style={[sharedStyles.subtitle, styles.subtitle]}>List not found.</Text>
      ) : (
        <Animated.ScrollView
          ref={scrollRef}
          style={sharedStyles.flexOne}
          contentContainerStyle={sharedStyles.scrollContent}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <ResourceHeader
            icon={<ListIcon width={22} height={22} color={colors.primary} />}
            spaceName={list.space_name}
            title={list.name}
            onLayout={handleHeaderLayout}
          />

          <View style={sharedStyles.resourceSection}>
            <ListProgress remaining={activeItems.length} checked={checkedItems.length} />

            {linkedInventories.map((inventory) => (
              <LinkedResourceCard
                key={inventory.id}
                label="Linked inventory"
                name={inventory.name}
                onPress={() =>
                  router.replace({
                    pathname: "/inventories/[inventoryId]",
                    params: { inventoryId: inventory.id },
                  })
                }
              />
            ))}
          </View>

          {list.items.length === 0 ? (
            <EmptyState title="Nothing here yet" hint="Add your first item" onPress={() => openItemEditor()} />
          ) : (
            <View style={styles.itemSections}>
              {activeItems.length > 0 && (
                <SectionHeading title="Active items" reorderable={activeItems.length > 1 && !busy} />
              )}

              {activeItems.length > 0 ? (
                <View style={[sharedStyles.itemGroup, styles.activeGroup]}>
                  <SortableGroup
                    data={activeItems}
                    scrollRef={scrollRef}
                    disabled={busy}
                    onReorder={handleReorder}
                    renderItem={renderItem}
                  />
                </View>
              ) : (
                <View style={styles.allChecked}>
                  {checkedItems.length > 0 && <CheckmarkIcon width={24} height={24} color={colors.secondary} />}

                  <Text style={sharedStyles.subtitle}>
                    {totalItems === 0 ? "No active items." : "No remaining items."}
                  </Text>
                </View>
              )}

              {renderSection("checked", checkedItems)}

              {savedItems.length > 0 && (
                <>
                  <View style={sharedStyles.separator} />

                  {renderSection("saved_for_later", savedItems)}
                </>
              )}
            </View>
          )}
        </Animated.ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    marginTop: spacing.xs,
  },
  itemSections: {
    gap: spacing.md,
  },
  activeGroup: {
    ...sharedStyles.outline,
    borderColor: colors.borderWarm,
  },
  secondaryGroup: {
    paddingHorizontal: spacing.md,
  },
  allChecked: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  checkedHeader: {
    ...sharedStyles.outline,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
  },
});
