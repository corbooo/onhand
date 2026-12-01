import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

import { isConnectionError } from "@/lib/api";
import { readCache, writeCache, removeCache } from "@/lib/cache";
import { createReadRetry } from "@/lib/retry";
import { supabase } from "@/lib/supabase";

type ResourceResult<T> = {
  scope: string;
  data: T | null;
  error: string | null;
  refreshing: boolean;
  refreshError: string | null;
};

export function useResourceDetail<Item extends { id: string }, T extends { items: Item[] }>(
  resourceId: string | undefined,
  loadResource: (id: string) => Promise<T>,
  resourceType: "list" | "inventory",
) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const cacheKey = `${resourceType}:${resourceId}`;
  const scope = !authLoading && userId && resourceId ? `${userId}:${cacheKey}` : null;


  const [result, setResult] = useState<ResourceResult<T> | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [pendingItemIds, setPendingItemIds] = useState<Set<string>>(new Set());

  const requestVersion = useRef(0);
  const exclusiveMutation = useRef(false);
  const pendingRequests = useRef(new Map<string, symbol>());
  const confirmedData = useRef<T | null>(null);

  const current = result?.scope === scope ? result : null;

  const data = current?.data ?? null;
  const refreshing = current?.refreshing ?? false;
  const error = current?.error ?? null;
  const refreshError = current?.refreshError ?? null;

  const loading = authLoading || (!!scope && (!current || (data === null && refreshing)));

  const readOnly = refreshing || refreshError !== null;

  useEffect(() => {
    setResult(null);
    setBlocking(false);
    setPendingItemIds(new Set());

    return () => {
      requestVersion.current++;
      exclusiveMutation.current = false;
      pendingRequests.current.clear();
      confirmedData.current = null;
    };
  }, [scope]);

  useFocusEffect(
    useCallback(() => {
      if (!scope || !userId || !resourceId || exclusiveMutation.current || pendingRequests.current.size > 0) return;

      let active = true;
      const version = ++requestVersion.current;
      const retry = createReadRetry();

      const cached = readCache<T>(userId, cacheKey);
      const cachedData = Array.isArray(cached?.data?.items) ? cached.data : null;

      confirmedData.current = null;

      setResult({
        scope,
        data: cachedData,
        error: null,
        refreshing: true,
        refreshError: null,
      });

      async function refreshResource() {
        try {
          const data = await loadResource(resourceId!);

          if (!active || requestVersion.current !== version) return;

          const { data: auth, error } =
            await supabase.auth.getSession();

          if (!active || requestVersion.current !== version) return;
          if (error) throw error;
          if (auth.session?.user.id !== userId) return;

          confirmedData.current = data;
          writeCache(userId!, cacheKey, data);

          setResult({
            scope: scope!,
            data,
            error: null,
            refreshing: false,
            refreshError: null,
          });
        } catch (error) {
          if (!active || requestVersion.current !== version) return;

          const message = error instanceof Error ? error.message : "Could not load resource";

          const connectionError = isConnectionError(error);
          const retainCache =
            cachedData !== null && connectionError;

          if (!connectionError) {
            removeCache(userId!, cacheKey);
          }

          setResult({
            scope: scope!,
            data: retainCache ? cachedData : null,
            error: retainCache ? null : message,
            refreshing: false,
            refreshError: retainCache ? message : null,
          });

          retry.schedule(error, () => {
            if (active && requestVersion.current === version) {
              void refreshResource();
            }
          });
        }
      }

      void refreshResource();

      return () => {
        active = false;
        retry.cancel();
      };
    }, [scope, userId, resourceId, cacheKey, loadResource]),
  );

  async function persistConfirmed(updated: T) {
    if (!userId || !scope) return;

    confirmedData.current = updated;

    try {
      const { data, error } = await supabase.auth.getSession();

      if (!error && data.session?.user.id === userId && confirmedData.current === updated) {
        writeCache(userId, cacheKey, updated);
      }
    } catch {
      console.warn("Could not persist confirmed data");
    }
  }

  async function mutate(change: (current: T) => Promise<T>, optimistic?: (current: T) => T) {
    if (!data || !scope || readOnly || exclusiveMutation.current || pendingRequests.current.size > 0)
      throw new Error("Resource is not ready");

    exclusiveMutation.current = true;
    const version = ++requestVersion.current;

    setBlocking(true);

    try {
      if (optimistic) {
        setResult({
          scope,
          data: optimistic(data),
          error: null,
          refreshing: false,
          refreshError: null,
        });
      }

      const updated = await change(data);

      if (requestVersion.current === version) {
        setResult({
          scope,
          data:
          updated, 
          error: null,
          refreshing: false,
          refreshError: null,
        });
        await persistConfirmed(updated);
      }
    } catch (error) {
      if (optimistic !== undefined && requestVersion.current === version) {
        setResult({
          scope,
          data,
          error: null,
          refreshing: false,
          refreshError: null,
        });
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
    if (!data || !scope || readOnly || exclusiveMutation.current || pendingRequests.current.has(itemId))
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

        const snapshot = confirmedData.current;

        if (snapshot) {
          await persistConfirmed({
            ...snapshot,
            items: snapshot.items.map((item) =>
              item.id === itemId ? confirmed : item
            ),
          });
        }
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
    refreshing,
    error,
    refreshError,
    userId,
    busy: blocking || readOnly || pendingItemIds.size > 0,
    blocking: blocking || readOnly,
    pendingItemIds,
    mutate,
    insertItem,
    removeResourceItem,
    mutateItem,
  };
}
