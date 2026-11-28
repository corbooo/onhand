import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

type ResourceResult<T> = {
  scope: string;
  data: T | null;
  error: string | null;
};

export function useResourceDetail<Item extends { id: string }, T extends { items: Item[] }>(
  resourceId: string | undefined,
  loadResource: (id: string) => Promise<T>,
) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const scope = !authLoading && userId && resourceId ? `${userId}:${resourceId}` : null;

  const [result, setResult] = useState<ResourceResult<T> | null>(null);
  const [busy, setBusy] = useState(false);

  const requestVersion = useRef(0);
  const writing = useRef(false);

  const [pendingItemIds, setPendingItemIds] = useState<Set<string>>(new Set());
  const pending = useRef(new Map<string, symbol>());

  const current = result?.scope === scope ? result : null;

  const data = current?.data ?? null;
  const error = current?.error ?? null;
  const loading = authLoading || (!!scope && current === null);

  useEffect(() => {
    setResult(null);
    setBusy(false);
    setPendingItemIds(new Set());

    return () => {
      requestVersion.current++;
      writing.current = false;
      pending.current.clear();
    };
  }, [scope]);

  useFocusEffect(
    useCallback(() => {
      if (!scope || !resourceId || writing.current || pending.current.size > 0) return;

      let active = true;
      const version = ++requestVersion.current;

      loadResource(resourceId)
        .then((data) => {
          if (active && requestVersion.current === version) {
            setResult({ scope, data, error: null });
          }
        })
        .catch((error) => {
          if (active && requestVersion.current === version) {
            setResult({
              scope,
              data: null,
              error: error instanceof Error ? error.message : "Could not load resource",
            });
          }
        });

      return () => {
        active = false;
      };
    }, [scope, resourceId, loadResource]),
  );

  async function mutate(change: (current: T) => Promise<T>, optimistic?: (current: T) => T) {
    if (!data || !scope || writing.current || pending.current.size > 0)
      throw new Error("Resource is not ready");

    writing.current = true;
    const version = ++requestVersion.current;

    setBusy(true);

    try {
      if (optimistic) {
        setResult({ scope, data: optimistic(data), error: null });
      }

      const updated = await change(data);

      if (requestVersion.current === version) {
        setResult({ scope, data: updated, error: null });
      }
    } catch (error) {
      if (optimistic !== undefined && requestVersion.current === version) {
        setResult({ scope, data, error: null });
      }

      throw error;
    } finally {
      if (requestVersion.current === version) {
        writing.current = false;
        setBusy(false);
      }
    }
  }

  function insertItem(temporaryItem: Item, create: (current: T) => Promise<Item>) {
    return mutate(
      async (current) => {
        const item = await create(current);

        return {
          ...current,
          items: [...current.items, item],
        };
      },
      (current) => ({
        ...current,
        items: [...current.items, temporaryItem],
      }),
    );
  }

  function removeResourceItem(itemId: string, remove: (current: T) => Promise<void>) {
    function withoutItem(current: T): T {
      return {
        ...current,
        items: current.items.filter((item) => item.id !== itemId),
      };
    }

    return mutate(async (current) => {
      await remove(current);
      return withoutItem(current);
    }, withoutItem);
  }

  async function mutateItem(
    itemId: string,
    optimistic: (item: Item) => Item,
    change: (current: T) => Promise<Item>,
  ) {
    if (!data || !scope || writing.current || pending.current.has(itemId))
      throw new Error("Item is not ready");

    const original = data.items.find((item) => item.id === itemId);

    if (!original) throw new Error("Item not found");

    const updated = optimistic(original);
    const token = Symbol();

    pending.current.set(itemId, token);
    setPendingItemIds(new Set(pending.current.keys()));

    requestVersion.current++;

    function replaceItem(replacement: Item) {
      setResult((previous) => {
        if (previous?.scope !== scope || !previous.data) {
          return previous;
        }

        return {
          ...previous,
          data: {
            ...previous.data,
            items: previous.data.items.map((item) => (item.id === itemId ? replacement : item)),
          },
        };
      });
    }

    try {
      replaceItem(updated);

      const confirmed = await change(data);

      if (pending.current.get(itemId) === token) {
        replaceItem(confirmed);
      }
    } catch (error) {
      if (pending.current.get(itemId) === token) {
        replaceItem(original);
      }

      throw error;
    } finally {
      if (pending.current.get(itemId) === token) {
        pending.current.delete(itemId);
        setPendingItemIds(new Set(pending.current.keys()));
      }
    }
  }

  return {
    data,
    loading,
    error,
    userId,
    busy: busy || pendingItemIds.size > 0,
    blocking: busy,
    pendingItemIds,
    mutate,
    insertItem,
    removeResourceItem,
    mutateItem,
  };
}
