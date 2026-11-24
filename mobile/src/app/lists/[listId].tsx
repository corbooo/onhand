import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";
import Animated from "react-native-reanimated";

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
import type { ListItem } from "@/features/lists/types";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, spacing } from "@/theme/tokens";

export default function ListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();
  const {
    list,
    loading,
    error,
    userId,
    adding,
    updatingItemId,
    removingChecked,
    createItem,
    updateItem,
    deleteItem,
    deleteCheckedItems,
  } = useList(listId);

  const [createOpen, setCreateOpen] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemQuantity, setNewItemQuantity] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const [editing, setEditing] = useState<ListItem | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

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
    setNewItemName("");
    setNewItemQuantity("");
    setAddError(null);
    setCreateOpen(true);
  }

  async function addItem() {
    const name = newItemName.trim();
    if (!name || !list || adding) return;

    setAddError(null);
    try {
      await createItem({ name, quantity: newItemQuantity.trim() });
      setCreateOpen(false);
    } catch (error) {
      setAddError(error instanceof Error ? error.message : "Could not add item");
    }
  }

  async function toggleChecked(item: ListItem) {
    if (!list || updatingItemId) return;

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
    if (!list || updatingItemId) return;

    setRemoveError(null);
    try {
      await deleteItem(itemId);
      setRemovingItem(null);
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Could not remove item");
    }
  }

  async function removeCheckedItems() {
    if (!list || removingChecked || updatingItemId !== null || adding) return;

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

  async function saveEdit() {
    if (!list || !editing || updatingItemId) return;

    const name = editing.name.trim();
    if (!name) {
      setEditError("Item name cannot be blank");
      return;
    }

    setEditError(null);
    try {
      await updateItem(editing.id, { name, quantity: editing.quantity.trim() });
      setEditing(null);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Could not save item");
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
        disabled={updatingItemId !== null || removingChecked}
        onToggle={() => toggleChecked(item)}
        onEdit={() => {
          setEditError(null);
          setEditing({ ...item });
        }}
        onRemove={() => {
          setRemoveError(null);
          setRemovingItem(item);
        }}
      />
    );
  }

  useScreenActions([
    {
      label: "Add Item",
      enabled: !!list && !!userId && !loading && !error,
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
        busy={updatingItemId !== null}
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
        busy={removingChecked}
        error={removeCheckedError}
        onConfirm={removeCheckedItems}
        onClose={() => setRemoveCheckedOpen(false)}
      />

      <ItemDialog
        visible={createOpen}
        title="Add item"
        name={newItemName}
        quantity={newItemQuantity}
        confirmLabel="Add"
        busy={adding}
        error={addError}
        onChangeName={setNewItemName}
        onChangeQuantity={setNewItemQuantity}
        onConfirm={addItem}
        onClose={() => setCreateOpen(false)}
      />

      <ItemDialog
        visible={editing !== null}
        title="Edit item"
        name={editing?.name ?? ""}
        quantity={editing?.quantity ?? ""}
        confirmLabel="Save"
        busy={updatingItemId !== null}
        error={editError}
        onChangeName={(name) => setEditing((current) => (current ? { ...current, name } : null))}
        onChangeQuantity={(quantity) =>
          setEditing((current) => (current ? { ...current, quantity } : null))
        }
        onConfirm={saveEdit}
        onClose={() => setEditing(null)}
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
          contentContainerStyle={styles.listContent}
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
                <View style={sharedStyles.itemGroup}>{activeItems.map(renderItem)}</View>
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
                      disabled={removingChecked || updatingItemId !== null || adding}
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
  listContent: {
    paddingBottom: 90,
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
});
