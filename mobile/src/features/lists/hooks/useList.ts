import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

import {
  createListItem,
  deleteCheckedListItems,
  deleteListItem,
  getListDetail,
  updateListItem,
} from "@/features/lists/api";

import type { ListDetail, ListItemChanges, ListItemInput } from "@/features/lists/types";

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

  async function mutate(change: (current: ListDetail) => Promise<ListDetail>) {
    if (!list || !scope || writing.current) {
      throw new Error("List is not ready");
    }

    writing.current = true;
    const version = ++requestVersion.current;

    setBusy(true);

    try {
      const updated = await change(list);

      if (requestVersion.current === version) {
        setResult({
          scope,
          list: updated,
          error: null,
        });
      }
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
    return mutate(async (current) => {
      const updated = await updateListItem(current.id, itemId, changes);

      return {
        ...current,
        items: current.items.map((item) => (item.id === updated.id ? updated : item)),
      };
    });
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

  function deleteCheckedItems() {
    return mutate(async (current) => {
      const deletedIds = await deleteCheckedListItems(current.id);
      const deleted = new Set(deletedIds);

      return {
        ...current,
        items: current.items.filter((item) => !deleted.has(item.id)),
      };
    });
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
    deleteCheckedItems,
  };
}
