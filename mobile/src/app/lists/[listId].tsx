import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { Stack, useLocalSearchParams } from "expo-router";

import CheckmarkIcon from "@/assets/icons/checkmark.svg";
import DragIcon from "@/assets/icons/drag.svg";
import ListIcon from "@/assets/icons/list.svg";
import SavedIcon from "@/assets/icons/saved.svg";

import CollapsibleSection from "@/components/ui/CollapsibleSection";
import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import DropdownMenu from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import ItemDialog from "@/components/dialogs/ItemDialog";
import ListItemRow from "@/components/lists/ListItemRow";
import ListProgress from "@/components/lists/ListProgress";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SortableGroup from "@/components/ui/SortableGroup";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { useList } from "@/features/lists/hooks/useList";
import type {
  ListItem,
  ListItemInput,
  ListItemChanges,
  ListItemSection,
} from "@/features/lists/types";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type ItemEditor = ListItemInput & {
  itemId?: string;
};

type SectionAction = {
  section: ListItemSection;
  action: "restore" | "remove";
};

export default function ListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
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
    blocking,
    pendingItemIds,
    createItem,
    updateItem,
    deleteItem,
    restoreSection,
    deleteSection,
    reorderItems,
  } = useList(listId);

  const [editor, setEditor] = useState<ItemEditor | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [removingItem, setRemovingItem] = useState<ListItem | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const [sectionAction, setSectionAction] = useState<SectionAction | null>(null);
  const [sectionActionError, setSectionActionError] = useState<string | null>(null);

  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);

  const activeItems = list?.items.filter((item) => !item.checked && !item.saved_for_later) ?? [];
  const checkedItems = list?.items.filter((item) => item.checked) ?? [];
  const savedItems = list?.items.filter((item) => item.saved_for_later) ?? [];
  const totalItems = activeItems.length + checkedItems.length;

  function openCreateDialog() {
    if (busy) return;

    setFormError(null);
    setEditor({ name: "", quantity: "" });
  }

  function openEditDialog(item: ListItem) {
    if (busy) return;

    setFormError(null);
    setEditor({
      itemId: item.id,
      name: item.name,
      quantity: item.quantity,
    });
  }

  async function saveItem() {
    if (!editor || !list || busy) return;

    const name = editor.name.trim();

    if (!name) {
      setFormError("Item name cannot be blank");
      return;
    }

    const input = {
      name,
      quantity: editor.quantity.trim(),
    };

    setFormError(null);

    const submittedEditor = editor;

    try {
      const request = editor.itemId ? updateItem(editor.itemId, input) : createItem(input);

      setEditor(null);

      await request;
    } catch (error) {
      setEditor(submittedEditor);
      setFormError(error instanceof Error ? error.message : "Could not save item");
    }
  }

  async function handleItemChange(itemId: string, changes: ListItemChanges) {
    if (!list || blocking || pendingItemIds.has(itemId)) return;

    try {
      await updateItem(itemId, changes);
    } catch (error) {
      showMessage(
        "Could not update item",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  }

  async function removeItem(itemId: string) {
    if (!list || busy) return;

    setRemoveError(null);
    try {
      await deleteItem(itemId);
      setRemovingItem(null);
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Could not remove item");
    }
  }

  async function handleSectionAction() {
    if (!list || !sectionAction || busy) return;

    setSectionActionError(null);

    try {
      if (sectionAction.action === "restore") {
        await restoreSection(sectionAction.section);
      } else {
        await deleteSection(sectionAction.section);
      }

      setSectionAction(null);
    } catch (error) {
      setSectionActionError(error instanceof Error ? error.message : "Could not update items");
    }
  }

  async function handleReorder(items: ListItem[]) {
    if (!list || busy) return;

    try {
      await reorderItems(items.map((item) => item.id));
    } catch (error) {
      showMessage(
        "Could not save item order",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  }

  function openSectionAction(section: ListItemSection, action: SectionAction["action"]) {
    setSectionActionError(null);
    setSectionAction({ section, action });
  }

  function showMessage(title: string, message: string) {
    setMessage({ title, message });
  }

  function renderItem(item: ListItem, index: number) {
    return (
      <ListItemRow
        key={item.id}
        name={item.name}
        quantity={item.quantity}
        checked={item.checked}
        divider={index > 0 && !item.checked && !item.saved_for_later}
        toggleDisabled={blocking || pendingItemIds.has(item.id)}
        disabled={busy}
        savedForLater={item.saved_for_later}
        onToggle={() =>
          handleItemChange(
            item.id,
            item.saved_for_later ? { saved_for_later: false } : { checked: !item.checked },
          )
        }
        onSaveForLater={() => handleItemChange(item.id, { saved_for_later: true })}
        onEdit={() => openEditDialog(item)}
        onRemove={() => {
          setRemoveError(null);
          setRemovingItem(item);
        }}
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
              {
                label: saved ? "Restore all" : "Uncheck all",
                onPress: () => openSectionAction(section, "restore"),
              },
              {
                label: "Remove all",
                destructive: true,
                onPress: () => openSectionAction(section, "remove"),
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
      onPress: openCreateDialog,
    },
  ]);

  const restoringSection = sectionAction?.action === "restore";
  const savedSection = sectionAction?.section === "saved_for_later";
  const sectionName = savedSection ? "saved" : "checked";
  const restoreLabel = savedSection ? "Restore all" : "Uncheck all";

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
        icon={<ListIcon width={26} height={26} color={colors.primary} />}
        label={list?.space_name}
        title={list?.name}
        animatedStyle={compactHeaderStyle}
      />

      <MessageDialog
        visible={message !== null}
        title={message?.title ?? ""}
        message={message?.message ?? ""}
        onClose={() => setMessage(null)}
      />

      <MessageDialog
        visible={removingItem !== null}
        title="Remove item?"
        message={`Remove "${removingItem?.name ?? ""}" from this list?`}
        confirmLabel="Remove"
        destructive
        busy={busy}
        error={removeError}
        onConfirm={() => {
          if (removingItem) {
            void removeItem(removingItem.id);
          }
        }}
        onClose={() => setRemovingItem(null)}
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
        busy={busy}
        error={sectionActionError}
        onConfirm={handleSectionAction}
        onClose={() => setSectionAction(null)}
      />

      {editor !== null && (
        <ItemDialog
          visible={editor !== null}
          title={editor?.itemId ? "Edit item" : "Add item"}
          name={editor?.name ?? ""}
          quantity={editor?.quantity ?? ""}
          confirmLabel={editor?.itemId ? "Save" : "Add"}
          busy={busy}
          error={formError}
          onChangeName={(name) => setEditor((current) => (current ? { ...current, name } : null))}
          onChangeQuantity={(quantity) =>
            setEditor((current) => (current ? { ...current, quantity } : null))
          }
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
          style={styles.list}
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

          <ListProgress remaining={activeItems.length} checked={checkedItems.length} />

          {list.items.length === 0 ? (
            <EmptyState
              title="Nothing here yet"
              hint="Add your first item"
              onPress={openCreateDialog}
            />
          ) : (
            <View style={styles.itemSections}>
              {activeItems.length > 0 && (
                <View style={sharedStyles.rowBetween}>
                  <Text style={sharedStyles.sectionTitle}>Active items</Text>

                  {activeItems.length > 1 && (
                    <View style={styles.reorderHint}>
                      <DragIcon width={14} height={14} color={colors.muted} />
                      <Text style={sharedStyles.caption}>Hold to reorder</Text>
                    </View>
                  )}
                </View>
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
                  {checkedItems.length > 0 && (
                    <CheckmarkIcon width={24} height={24} color={colors.secondary} />
                  )}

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
  list: {
    flex: 1,
  },
  itemSections: {
    gap: spacing.md,
  },
  reorderHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  activeGroup: {
    borderWidth: 1,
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
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
  },
});
