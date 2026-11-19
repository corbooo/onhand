import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import ListIcon from "@/assets/icons/list.svg";

import CheckmarkIcon from "@/assets/icons/checkmark.svg";
import DropdownMenu from "@/components/ui/DropdownMenu";
import EmptyState from "@/components/ui/EmptyState";
import ItemDialog from "@/components/dialogs/ItemDialog";
import ListItemRow from "@/components/lists/ListItemRow";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";

import { useAuth } from "@/context/AuthContext";

import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ListItem = {
  id: string;
  name: string;
  quantity: string;
  checked: boolean;
};

type ListDetail = {
  id: string;
  space_id: string;
  space_name: string;
  name: string;
  items: ListItem[];
};

export default function ListScreen() {
  const { listId, create } = useLocalSearchParams<{ listId: string; create?: string }>();
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();

  const [list, setList] = useState<ListDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemQuantity, setNewItemQuantity] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [editing, setEditing] = useState<ListItem | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [removingItem, setRemovingItem] = useState<ListItem | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const [removeCheckedOpen, setRemoveCheckedOpen] = useState(false);
  const [removingChecked, setRemovingChecked] = useState(false);
  const [removeCheckedError, setRemoveCheckedError] = useState<string | null>(null);

  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);

  const [checkedExpanded, setCheckedExpanded] = useState(true);

  const userId = session?.user.id;

  const activeItems = list?.items.filter((item) => !item.checked) ?? [];
  const checkedItems = list?.items.filter((item) => item.checked) ?? [];

  const totalItems = list?.items.length ?? 0;
  const checkedCount = checkedItems.length;

  const checkedProgress = totalItems > 0 ? checkedCount / totalItems : 0;

  useEffect(() => {
    if (create !== "item" || authLoading || loading) return;

    router.setParams({ create: "" });

    if (userId && list && !error) {
      openCreateDialog();
    }
  }, [create, router, authLoading, loading, userId, list, error]);

  useEffect(() => {
    let active = true;

    setList(null);
    setError(null);

    if (authLoading || !userId || !listId) {
      setLoading(authLoading);
      return () => {
        active = false;
      };
    }

    setLoading(true);

    apiGet<ListDetail>(`/lists/${listId}`)
      .then((data) => {
        if (active) setList(data);
      })
      .catch((error) => {
        if (active) {
          setError(error instanceof Error ? error.message : "Could not load list");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [listId, userId, authLoading]);

  function openCreateDialog() {
    setNewItemName("");
    setNewItemQuantity("");
    setAddError(null);
    setCreateOpen(true);
  }

  async function addItem() {
    const name = newItemName.trim();

    if (!name || !list || adding) return;

    setAdding(true);
    setAddError(null);

    try {
      const newItem = await apiPost<ListItem>(`/lists/${list.id}/items`, {
        name,
        quantity: newItemQuantity.trim(),
      });

      setList((current) =>
        current ? { ...current, items: [...current.items, newItem] } : current,
      );

      setCreateOpen(false);
    } catch (error) {
      setAddError(error instanceof Error ? error.message : "Could not add item");
    } finally {
      setAdding(false);
    }
  }

  async function toggleChecked(item: ListItem) {
    if (!list || updatingItemId) return;

    setUpdatingItemId(item.id);

    try {
      const updated = await apiPatch<ListItem>(`/lists/${list.id}/items/${item.id}`, {
        checked: !item.checked,
      });

      setList((current) =>
        current
          ? {
              ...current,
              items: current.items.map((existing) =>
                existing.id === updated.id ? updated : existing,
              ),
            }
          : current,
      );
    } catch (error) {
      showMessage(
        "Could not update item",
        error instanceof Error ? error.message : "Unknown error",
      );
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function removeItem(itemId: string) {
    if (!list || updatingItemId) return;

    setUpdatingItemId(itemId);
    setRemoveError(null);

    try {
      await apiDelete(`/lists/${list.id}/items/${itemId}`);

      setList((current) =>
        current
          ? {
              ...current,
              items: current.items.filter((item) => item.id !== itemId),
            }
          : current,
      );
      setRemovingItem(null);
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Could not remove item");
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function removeCheckedItems() {
    if (!list || removingChecked || updatingItemId !== null || adding) return;

    setRemovingChecked(true);
    setRemoveCheckedError(null);

    try {
      const deleteIds = await apiDelete<string[]>(`/lists/${list.id}/items/checked`);

      const deleted = new Set(deleteIds);

      setList((current) =>
        current?.id === list.id
          ? {
              ...current,
              items: current.items.filter((items) => !deleted.has(items.id)),
            }
          : current,
      );

      setRemoveCheckedOpen(false);
    } catch (error) {
      setRemoveCheckedError(
        error instanceof Error ? error.message : "Could no remove checked items",
      );
    } finally {
      setRemovingChecked(false);
    }
  }

  async function saveEdit() {
    if (!list || !editing || updatingItemId) return;

    const name = editing.name.trim();

    if (!name) {
      setEditError("Item name cannot be blank");
      return;
    }

    setUpdatingItemId(editing.id);
    setEditError(null);

    try {
      const updated = await apiPatch<ListItem>(`/lists/${list.id}/items/${editing.id}`, {
        name,
        quantity: editing.quantity.trim(),
      });

      setList((current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) => (item.id === updated.id ? updated : item)),
            }
          : current,
      );

      setEditing(null);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Could not save item");
    } finally {
      setUpdatingItemId(null);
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
        <>
          <View style={styles.header}>
            <ListIcon width={40} height={40} color={colors.primary} />

            <View style={styles.headerInfo}>
              <Text style={styles.spaceLabel}>{list.space_name}</Text>
              <Text style={styles.listTitle} numberOfLines={2}>
                {list.name}
              </Text>

              <Text style={sharedStyles.subtitle}>
                {totalItems === 0 ? "0 items" : `${checkedCount} of ${totalItems} checked off`}
              </Text>
            </View>

            <View style={{ width: 40 }} />
          </View>

          {totalItems > 0 && (
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${checkedProgress * 100}%` }]} />
            </View>
          )}

          <View style={sharedStyles.divider} />

          <View style={styles.sectionHeader}>
            <Pressable
              style={[sharedStyles.primaryButton, styles.addButton]}
              onPress={() => openCreateDialog()}
              disabled={adding || updatingItemId !== null || removingChecked}
            >
              <Text style={sharedStyles.primaryButtonText}>+ Add item</Text>
            </Pressable>
          </View>

          {list.items.length === 0 ? (
            <EmptyState
              title="Nothing here yet"
              hint="Add your first item"
              onPress={openCreateDialog}
            />
          ) : (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {activeItems.length > 0 ? (
                <View style={styles.itemGroup}>{activeItems.map(renderItem)}</View>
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
                      <View
                        style={{
                          transform: [{ rotate: checkedExpanded ? "90deg" : "0deg" }],
                        }}
                      >
                        <ForwardIcon width={16} height={16} color={colors.muted} />
                      </View>

                      <Text style={styles.checkedTitle}>Checked ({checkedItems.length})</Text>
                    </Pressable>

                    <DropdownMenu
                      trigger={<Text style={styles.moreIcon}>⋮</Text>}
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
                    <View style={styles.itemGroup}>{checkedItems.map(renderItem)}</View>
                  )}
                </>
              )}
            </ScrollView>
          )}
        </>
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
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 8,
    marginBottom: 24,
  },
  headerInfo: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  spaceLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.secondary,
    textTransform: "uppercase",
    letterSpacing: 1,
    textAlign: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  progressTrack: {
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 16,
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.secondary,
    borderRadius: 3,
  },
  listTitle: {
    fontSize: 40,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 4,
  },
  addButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 12,
    paddingBottom: 90,
  },
  itemGroup: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  checkedHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
  },
  checkedToggle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
  },
  moreIcon: {
    fontSize: 24,
    color: colors.muted,
  },
  checkedTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.muted,
  },
  allChecked: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
});
