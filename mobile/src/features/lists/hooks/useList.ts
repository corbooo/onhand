
import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";

import {
  createListItem,
  deleteCheckedListItems,
  deleteListItem,
  getListDetail,
  updateListItem,
} from "@/features/lists/api";

import type {
  ListDetail,
  ListItemChanges,
  ListItemInput,
} from "@/features/lists/types";

export function useList(listId: string | undefined) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [list, setList] = useState<ListDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [adding, setAdding] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [removingChecked, setRemovingChecked] = useState(false);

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

    getListDetail(listId)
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

  async function createItem(input: ListItemInput) {
    if (!list || adding) return;

    setAdding(true);

    try {
      const item = await createListItem(list.id, input);

      setList((current) =>
        current?.id === list.id
          ? { ...current, items: [...current.items, item] }
          : current,
      );
    } finally {
      setAdding(false);
    }
  }

  async function updateItem(itemId: string, changes: ListItemChanges) {
    if (!list || updatingItemId) return;

    setUpdatingItemId(itemId);

    try {
      const updated = await updateListItem(list.id, itemId, changes);

      setList((current) =>
        current?.id === list.id
          ? {
              ...current,
              items: current.items.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            }
          : current,
      );
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function deleteItem(itemId: string) {
    if (!list || updatingItemId) return;

    setUpdatingItemId(itemId);

    try {
      await deleteListItem(list.id, itemId);

      setList((current) =>
        current?.id === list.id
          ? {
              ...current,
              items: current.items.filter((item) => item.id !== itemId),
            }
          : current,
      );
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function deleteCheckedItems() {
    if (!list || removingChecked || updatingItemId !== null || adding) return;

    setRemovingChecked(true);

    try {
      const deletedIds = await deleteCheckedListItems(list.id);
      const deleted = new Set(deletedIds);

      setList((current) =>
        current?.id === list.id
          ? {
              ...current,
              items: current.items.filter((item) => !deleted.has(item.id)),
            }
          : current,
      );
    } finally {
      setRemovingChecked(false);
    }
  }

  return {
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
  };
}
