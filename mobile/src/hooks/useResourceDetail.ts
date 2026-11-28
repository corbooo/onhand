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
  const [blocking, setBlocking] = useState(false);
  const [pendingItemIds, setPendingItemIds] = useState<Set<string>>(new Set());

  const requestVersion = useRef(0);
  const exclusiveMutation = useRef(false);
  const pendingRequests = useRef(new Map<string, symbol>());

  const current = result?.scope === scope ? result : null;

  const data = current?.data ?? null;
  const error = current?.error ?? null;
  const loading = authLoading || (!!scope && current === null);

  useEffect(() => {
    setResult(null);
    setBlocking(false);
    setPendingItemIds(new Set());

    return () => {
      requestVersion.current++;
      exclusiveMutation.current = false;
      pendingRequests.current.clear();
    };
  }, [scope]);

  useFocusEffect(
    useCallback(() => {
      if (!scope || !resourceId || exclusiveMutation.current || pendingRequests.current.size > 0)
        return;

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
    if (!data || !scope || exclusiveMutation.current || pendingRequests.current.size > 0)
      throw new Error("Resource is not ready");

    exclusiveMutation.current = true;
    const version = ++requestVersion.current;

    setBlocking(true);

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
        exclusiveMutation.current = false;
        setBlocking(false);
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
    if (!data || !scope || exclusiveMutation.current || pendingRequests.current.has(itemId))
      throw new Error("Item is not ready");

    const original = data.items.find((item) => item.id === itemId);

    if (!original) throw new Error("Item not found");

    const updated = optimistic(original);
    const token = Symbol();

    pendingRequests.current.set(itemId, token);
    setPendingItemIds(new Set(pendingRequests.current.keys()));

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

      if (pendingRequests.current.get(itemId) === token) {
        replaceItem(confirmed);
      }
    } catch (error) {
      if (pendingRequests.current.get(itemId) === token) {
        replaceItem(original);
      }

      throw error;
    } finally {
      if (pendingRequests.current.get(itemId) === token) {
        pendingRequests.current.delete(itemId);
        setPendingItemIds(new Set(pendingRequests.current.keys()));
      }
    }
  }

  return {
    data,
    loading,
    error,
    userId,
    busy: blocking || pendingItemIds.size > 0,
    blocking,
    pendingItemIds,
    mutate,
    insertItem,
    removeResourceItem,
    mutateItem,
  };
}
