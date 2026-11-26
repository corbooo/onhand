import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import Sortable from "react-native-sortables";
import { Stack, useLocalSearchParams } from "expo-router";

import CheckmarkIcon from "@/assets/icons/checkmark.svg";
import ForwardIcon from "@/assets/icons/forward.svg";
import ListIcon from "@/assets/icons/list.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import DropdownMenu from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import ItemDialog from "@/components/dialogs/ItemDialog";
import ListItemRow from "@/components/lists/ListItemRow";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import ResourceHeader from "@/components/ui/ResourceHeader";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { useScreenActions } from "@/context/MenuContext";
import { useList } from "@/features/lists/hooks/useList";
import type { ListItem, ListItemInput } from "@/features/lists/types";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, radius, spacing } from "@/theme/tokens";

type ItemEditor = ListItemInput & {
  itemId?: string;
};

function getListItemKey(item: ListItem): string {
  return item.id;
}

export default function ListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();
  const scrollRef = useAnimatedRef<ScrollView>();
  const {
    list,
    loading,
    error,
    userId,
    busy,
    createItem,
    updateItem,
    deleteItem,
    deleteCheckedItems,
    reorderItems: persistOrder,
  } = useList(listId);

  const [editor, setEditor] = useState<ItemEditor | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [removingItem, setRemovingItem] = useState<ListItem | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const [removeCheckedOpen, setRemoveCheckedOpen] = useState(false);
  const [removeCheckedError, setRemoveCheckedError] = useState<string | null>(null);

  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);
  const [checkedExpanded, setCheckedExpanded] = useState(true);

  const activeItems = list?.items.filter((item) => !item.checked) ?? [];
  const checkedItems = list?.items.filter((item) => item.checked) ?? [];
  const totalItems = list?.items.length ?? 0;
  const checkedCount = checkedItems.length;
  const checkedProgress = totalItems > 0 ? checkedCount / totalItems : 0;
  const progressSummary =
    totalItems === 0 ? "0 items" : `${checkedCount} of ${totalItems} checked off`;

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

    try {
      if (editor.itemId) {
        await updateItem(editor.itemId, input);
      } else {
        await createItem(input);
      }

      setEditor(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save item");
    }
  }

  async function toggleChecked(item: ListItem) {
    if (!list || busy) return;

    try {
      await updateItem(item.id, { checked: !item.checked });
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

  async function removeCheckedItems() {
    if (!list || busy) return;

    setRemoveCheckedError(null);
    try {
      await deleteCheckedItems();
      setRemoveCheckedOpen(false);
    } catch (error) {
      setRemoveCheckedError(
        error instanceof Error ? error.message : "Could not remove checked items",
      );
    }
  }

  async function reorderItems(items: ListItem[]) {
    if (!list || busy) return;

    try {
      await persistOrder(items.map((item) => item.id));
    } catch (error) {
      showMessage(
        "Could not save item order",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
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
        divider={index > 0}
        disabled={busy}
        onToggle={() => toggleChecked(item)}
        onEdit={() => openEditDialog(item)}
        onRemove={() => {
          setRemoveError(null);
          setRemovingItem(item);
        }}
      />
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

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <CollapsibleTopBar
        leading={<SpaceBackButton />}
        icon={<ListIcon width={26} height={26} color={colors.primary} />}
        label={list?.space_name}
        title={list?.name}
        summary={progressSummary}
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
        visible={removeCheckedOpen}
        title="Remove checked items?"
        message="All checked items will be removed from this list."
        confirmLabel="Remove"
        destructive
        busy={busy}
        error={removeCheckedError}
        onConfirm={removeCheckedItems}
        onClose={() => setRemoveCheckedOpen(false)}
      />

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

          <View style={styles.progressSection}>
            {totalItems > 0 && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${checkedProgress * 100}%` }]} />
              </View>
            )}
            <Text style={styles.progressLabel}>{progressSummary}</Text>
          </View>

          <View style={sharedStyles.divider} />

          {list.items.length === 0 ? (
            <EmptyState
              title="Nothing here yet"
              hint="Add your first item"
              onPress={openCreateDialog}
            />
          ) : (
            <View style={styles.itemSections}>
              {activeItems.length > 0 ? (
                <View style={sharedStyles.itemGroup}>
                  <Sortable.Grid
                    columns={1}
                    data={activeItems}
                    overDrag="none"
                    keyExtractor={getListItemKey}
                    scrollableRef={scrollRef}
                    sortEnabled={!busy}
                    dragActivationDelay={300}
                    activeItemScale={1.03}
                    inactiveItemOpacity={1}
                    showDropIndicator
                    customHandle
                    dropIndicatorStyle={{
                      backgroundColor: colors.selection,
                      borderColor: colors.secondary,
                      borderRadius: radius.lg,
                    }}
                    onDragEnd={({ data, fromIndex, toIndex }) => {
                      if (fromIndex !== toIndex) {
                        void reorderItems(data);
                      }
                    }}
                    renderItem={({ item, index }) => (
                      <View style={styles.draggableItem}>{renderItem(item, index)}</View>
                    )}
                  />
                </View>
              ) : (
                <View style={styles.allChecked}>
                  <CheckmarkIcon width={24} height={24} color={colors.secondary} />
                  <Text style={sharedStyles.subtitle}>No remaining items.</Text>
                </View>
              )}

              {checkedItems.length > 0 && (
                <>
                  <View style={styles.checkedHeader}>
                    <Pressable
                      style={styles.checkedToggle}
                      onPress={() => setCheckedExpanded((current) => !current)}
                    >
                      <View style={{ transform: [{ rotate: checkedExpanded ? "90deg" : "0deg" }] }}>
                        <ForwardIcon width={16} height={16} color={colors.muted} />
                      </View>
                      <Text style={styles.checkedTitle}>Checked ({checkedItems.length})</Text>
                    </Pressable>

                    <DropdownMenu
                      disabled={busy}
                      actions={[
                        {
                          label: "Remove checked items",
                          destructive: true,
                          onPress: () => {
                            setRemoveCheckedError(null);
                            setRemoveCheckedOpen(true);
                          },
                        },
                      ]}
                    />
                  </View>

                  {checkedExpanded && (
                    <View style={sharedStyles.itemGroup}>{checkedItems.map(renderItem)}</View>
                  )}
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
  progressSection: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  progressTrack: {
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.secondary,
    borderRadius: 3,
  },
  progressLabel: {
    fontSize: fontSize.caption,
    color: colors.muted,
    textAlign: "center",
  },
  subtitle: {
    marginTop: spacing.xs,
  },
  list: {
    flex: 1,
  },
  itemSections: {
    gap: spacing.md,
  },
  checkedHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.md,
  },
  checkedToggle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: layout.touchTarget,
  },
  checkedTitle: {
    fontSize: fontSize.body,
    fontWeight: "600",
    color: colors.muted,
  },
  allChecked: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  draggableItem: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
  },
});
