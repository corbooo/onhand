import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

import {
  createListItem,
  deleteListItem,
  getListDetail,
  updateListItem,
  restoreListSection,
  deleteListSection,
  reorderListItems,
} from "@/features/lists/api";

import type {
  ListDetail,
  ListItemChanges,
  ListItemInput,
  ListItemSection,
} from "@/features/lists/types";

type ListResult = {
  scope: string;
  list: ListDetail | null;
  error: string | null;
};

export function useList(listId: string | undefined) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const scope = !authLoading && userId && listId ? `${userId}:${listId}` : null;

  const [result, setResult] = useState<ListResult | null>(null);
  const [busy, setBusy] = useState(false);

  const requestVersion = useRef(0);
  const writing = useRef(false);

  const current = result?.scope === scope ? result : null;

  const list = current?.list ?? null;
  const error = current?.error ?? null;
  const loading = authLoading || (!!scope && current === null);

  useEffect(() => {
    setResult(null);
    setBusy(false);

    return () => {
      requestVersion.current++;
      writing.current = false;
    };
  }, [scope]);

  useFocusEffect(
    useCallback(() => {
      if (!scope || !listId || writing.current) return;

      let active = true;
      const version = ++requestVersion.current;

      getListDetail(listId)
        .then((list) => {
          if (active && requestVersion.current === version) {
            setResult({ scope, list, error: null });
          }
        })
        .catch((error) => {
          if (active && requestVersion.current === version) {
            setResult({
              scope,
              list: null,
              error: error instanceof Error ? error.message : "Could not load list",
            });
          }
        });

      return () => {
        active = false;
      };
    }, [scope, listId]),
  );

  async function mutate(
    change: (current: ListDetail) => Promise<ListDetail>,
    optimistic?: ListDetail,
  ) {
    if (!list || !scope || writing.current) {
      throw new Error("List is not ready");
    }

    writing.current = true;
    const version = ++requestVersion.current;

    setBusy(true);

    try {
      if (optimistic) {
        setResult({ scope, list: optimistic, error: null });
      }

      const updated = await change(list);

      if (requestVersion.current === version) {
        setResult({ scope, list: updated, error: null });
      }
    } catch (error) {
      if (optimistic && requestVersion.current === version) {
        setResult({ scope, list, error: null });
      }

      throw error;
    } finally {
      if (requestVersion.current === version) {
        writing.current = false;
        setBusy(false);
      }
    }
  }

  function createItem(input: ListItemInput) {
    return mutate(async (current) => {
      const item = await createListItem(current.id, input);

      return {
        ...current,
        items: [...current.items, item],
      };
    });
  }

  function updateItem(itemId: string, changes: ListItemChanges) {
    if (!list) throw new Error("List is not ready");

    const optimistic = {
      ...list,
      items: list.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              ...changes,
              checked: changes.saved_for_later ? false : (changes.checked ?? item.checked),
              saved_for_later: changes.checked
                ? false
                : (changes.saved_for_later ?? item.saved_for_later),
            }
          : item,
      ),
    };

    return mutate(async (current) => {
      const updated = await updateListItem(current.id, itemId, changes);

      return {
        ...current,
        items: current.items.map((item) => (item.id === updated.id ? updated : item)),
      };
    }, optimistic);
  }

  function deleteItem(itemId: string) {
    return mutate(async (current) => {
      await deleteListItem(current.id, itemId);

      return {
        ...current,
        items: current.items.filter((item) => item.id !== itemId),
      };
    });
  }

  function restoreSection(section: ListItemSection) {
    return mutate(async (current) => {
      const restored = new Set(await restoreListSection(current.id, section));

      return {
        ...current,
        items: current.items.map((item) =>
          restored.has(item.id) ? { ...item, checked: false, saved_for_later: false } : item,
        ),
      };
    });
  }

  function deleteSection(section: ListItemSection) {
    return mutate(async (current) => {
      const deleted = new Set(await deleteListSection(current.id, section));

      return {
        ...current,
        items: current.items.filter((item) => !deleted.has(item.id)),
      };
    });
  }

  async function reorderItems(activeIds: string[]) {
    if (!list) throw new Error("List is not ready");

    const activeItems = new Map(
      list.items
        .filter((item) => !item.checked && !item.saved_for_later)
        .map((item) => [item.id, item]),
    );

    if (
      activeIds.length !== activeItems.size ||
      new Set(activeIds).size !== activeIds.length ||
      activeIds.some((id) => !activeItems.has(id))
    ) {
      throw new Error("List items have changed");
    }

    const orderedItems = activeIds.map((id) => activeItems.get(id)!);

    let index = 0;

    const reordered = {
      ...list,
      items: list.items.map((item) =>
        item.checked || item.saved_for_later ? item : orderedItems[index++],
      ),
    };

    return mutate(async (current) => {
      await reorderListItems(
        current.id,
        reordered.items.map((item) => item.id),
      );

      return reordered;
    }, reordered);
  }

  return {
    list,
    loading,
    error,
    userId,
    busy,
    createItem,
    updateItem,
    deleteItem,
    restoreSection,
    deleteSection,
    reorderItems,
  };
}
