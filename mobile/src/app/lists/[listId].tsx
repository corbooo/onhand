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
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";

import { useAuth } from "@/context/AuthContext";

import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ShoppingItem = {
  id: string;
  name: string;
  quantity: string;
  purchased: boolean;
};

type ListDetail = {
  id: string;
  space_id: string;
  space_name: string;
  name: string;
  items: ShoppingItem[];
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

  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [removingItem, setRemovingItem] = useState<ShoppingItem | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);

  const userId = session?.user.id;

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
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load list");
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
      const newItem = await apiPost<ShoppingItem>(`/lists/${list.id}/items`, {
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

  async function togglePurchased(item: ShoppingItem) {
    if (!list || updatingItemId) return;

    setUpdatingItemId(item.id);

    try {
      const updated = await apiPatch<ShoppingItem>(`/lists/${list.id}/items/${item.id}`, {
        purchased: !item.purchased,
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
      const updated = await apiPatch<ShoppingItem>(`/lists/${list.id}/items/${editing.id}`, {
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
            <ListIcon width={54} height={54} color={colors.primary} />

            <View style={styles.headerInfo}>
              <Text style={styles.spaceLabel}>{list.space_name}</Text>
              <Text style={styles.listTitle} numberOfLines={2}>{list.name}</Text>

              <Text style={sharedStyles.subtitle}>
                {list.items.length} {list.items.length === 1 ? "item" : "items"}
              </Text>
            </View>

            <View style={{ width: 54 }} />
          </View>

          <View style={sharedStyles.divider} />

          <View style={styles.sectionHeader}>
            <Pressable
              style={[sharedStyles.primaryButton, styles.addButton]}
              onPress={() => openCreateDialog()}
              disabled={adding || updatingItemId !== null}
            >
              <Text style={sharedStyles.primaryButtonText}>+ Add item</Text>
            </Pressable>
          </View>

          {list.items.length === 0 ? (
            <EmptyState
              icon={<ListIcon width={52} height={52} color={colors.primary} />}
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
              <View style={styles.itemGroup}>
                {list.items.map((item, index) => (
                  <View 
                    key={item.id}
                    style={[sharedStyles.row, styles.item, index > 0 && styles.itemDivider]}
                    >

                    <Pressable
                      style={styles.checkButton}
                      onPress={() => togglePurchased(item)}
                      disabled={updatingItemId !== null}
                    >
                      <View style={[styles.checkCircle, item.purchased && styles.checkedCircle]}>
                        {item.purchased && (
                          <CheckmarkIcon width={12} height={12} color={colors.background} />
                        )}
                      </View>
                    </Pressable>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemTitle, item.purchased && styles.purchased]}>
                        {item.name}
                      </Text>

                      {!!item.quantity && (
                        <Text style={[sharedStyles.subtitle, styles.subtitle]}>
                          {item.quantity}
                        </Text>
                      )}
                    </View>

                    <DropdownMenu
                      trigger={<Text style={styles.moreIcon}>⋮</Text>}
                      disabled={updatingItemId !== null}
                      actions={[
                        {
                          label: "Edit",
                          onPress: () => {
                            setEditError(null);
                            setEditing({ ...item });
                          },
                        },
                        {
                          label: "Remove",
                          destructive: true,
                          onPress: () => {
                            setRemoveError(null);
                            setRemovingItem(item);
                          },
                        },
                      ]}
                    />
                  </View>
                ))}
              </View>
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
  itemTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  item: {
    minHeight: 64,
    paddingVertical: 8,
    gap: 8,
  },
  itemGroup: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  itemDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  purchased: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  moreIcon: {
    fontSize: 24,
    color: colors.muted,
  },
  checkButton: {
    width: 40,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkedCircle: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
});
