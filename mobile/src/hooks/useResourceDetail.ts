import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { useCacheRevision } from "@/hooks/useCacheRevision";
import { useRealtimeRead } from "@/hooks/useRealtimeRead";
import { shouldReconcileMutation } from "@/lib/api";
import { cacheKeys, getCacheRevision, writeCache } from "@/lib/cache";
import { startCachedRead, type CachedReadState } from "@/lib/cachedRead";
import { reorderSubset } from "@/lib/reorder";
import { supabase } from "@/lib/supabase";
import type { ResourceType } from "@/types/resources";

type ResourceResult<T> = CachedReadState<T> & { scope: string };

export function useResourceDetail<Item extends { id: string }, T extends { id: string; items: Item[] }>(
  resourceId: string | undefined,
  loadResource: (id: string) => Promise<T>,
  resourceType: ResourceType,
) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;
  const cacheRevision = useCacheRevision(userId);
  const cacheKey = resourceId ? cacheKeys.resource(resourceType, resourceId) : "";
  const scope = !authLoading && userId && resourceId ? `${userId}:${cacheKey}:${cacheRevision}` : null;

  const [result, setResult] = useState<ResourceResult<T> | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [pendingItemIds, setPendingItemIds] = useState<Set<string>>(new Set());

  const requestVersion = useRef(0);
  const exclusiveMutation = useRef(false);
  const pendingRequests = useRef(new Map<string, symbol>());
  const confirmedData = useRef<T | null>(null);
  const recoveryRequired = useRef(false);

  const current = result?.scope === scope ? result : null;

  const data = current?.data ?? null;
  const refreshing = current?.refreshing ?? false;
  const error = current?.error ?? null;
  const refreshError = current?.refreshError ?? null;

  const loading = authLoading || (!!scope && (!current || (data === null && refreshing)));

  const readOnly = refreshing || refreshError !== null;
  const mutating = blocking || pendingItemIds.size > 0;

  useEffect(() => {
    setResult(null);
    setBlocking(false);
    setPendingItemIds(new Set());

    return () => {
      requestVersion.current++;
      exclusiveMutation.current = false;
      pendingRequests.current.clear();
      confirmedData.current = null;
      recoveryRequired.current = false;
    };
  }, [scope]);

  const { isReading, requestRefresh } = useRealtimeRead(
    scope ? cacheKey : null,
    useCallback(() => {
      if (!scope || !userId || !resourceId) return;

      const version = ++requestVersion.current;

      confirmedData.current = null;

      return startCachedRead<T>({
        userId,
        cacheKey,
        cacheRevision,
        load: () => loadResource(resourceId),
        isValid: (data) => Array.isArray(data?.items),
        isCurrent: () => requestVersion.current === version,
        onState: (state) => setResult({ ...state, scope }),
        onConfirmed: (data) => {
          confirmedData.current = data;
          recoveryRequired.current = false;
        },
      });
    }, [scope, userId, cacheKey, cacheRevision, resourceId, loadResource]),
    useCallback(() => !exclusiveMutation.current && pendingRequests.current.size === 0, []),
  );

  function isCacheCurrent() {
    return !!userId && getCacheRevision(userId) === cacheRevision;
  }

  async function persistConfirmed(updated: T) {
    if (!userId || !scope) return;

    confirmedData.current = updated;

    try {
      const { data, error } = await supabase.auth.getSession();

      if (!error && data.session?.user.id === userId && confirmedData.current === updated && isCacheCurrent()) {
        writeCache(userId, cacheKey, updated);
      }
    } catch {
      console.warn("Could not persist confirmed data");
    }
  }

  function reconcileAfterFailure(error: unknown, failedScope: string) {
    if (!shouldReconcileMutation(error)) return;

    recoveryRequired.current = true;

    setResult((previous) => (previous?.scope === failedScope ? { ...previous, refreshing: true } : previous));

    requestRefresh();
  }

  function requireMutationSnapshot(blocked: boolean) {
    const snapshot = confirmedData.current;

    if (!data || !snapshot || !scope || readOnly || recoveryRequired.current || exclusiveMutation.current || blocked)
      throw new Error("Resource is not ready");

    if (isReading()) throw new Error("Resource is refreshing");
    if (!isCacheCurrent()) throw new Error("Resource is no longer ready");

    return { snapshot, scope };
  }

  async function mutate(change: (current: T) => Promise<T>, optimistic?: (current: T) => T) {
    const { snapshot: original, scope } = requireMutationSnapshot(pendingRequests.current.size > 0);

    exclusiveMutation.current = true;
    const version = ++requestVersion.current;

    setBlocking(true);

    const showData = (updated: T) => {
      setResult({ scope, data: updated, error: null, refreshing: false, refreshError: null });
    };

    try {
      if (optimistic) showData(optimistic(original));

      const updated = await change(original);

      if (requestVersion.current === version && isCacheCurrent()) {
        showData(updated);
        await persistConfirmed(updated);
      }
    } catch (error) {
      if (requestVersion.current === version && isCacheCurrent()) {
        if (optimistic) showData(original);

        reconcileAfterFailure(error, scope);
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

        return { ...current, items: [...current.items, item] };
      },
      (current) => ({ ...current, items: [...current.items, temporaryItem] }),
    );
  }

  function appendImportedItems(loadItems: (id: string) => Promise<Item[]>) {
    return mutate(async (current) => {
      const imported = await loadItems(current.id);
      return { ...current, items: [...current.items, ...imported] };
    });
  }

  function removeResourceItem(itemId: string, remove: (current: T) => Promise<void>) {
    function withoutItem(current: T): T {
      return { ...current, items: current.items.filter((item) => item.id !== itemId) };
    }

    return mutate(async (current) => {
      await remove(current);
      return withoutItem(current);
    }, withoutItem);
  }

  function reorderResourceItems(
    orderedIds: string[],
    saveOrder: (resourceId: string, itemIds: string[]) => Promise<void>,
    matches?: (item: Item) => boolean,
  ) {
    function reorder(current: T): T {
      return { ...current, items: reorderSubset(current.items, orderedIds, matches) };
    }

    return mutate(async (current) => {
      const updated = reorder(current);

      await saveOrder(
        current.id,
        updated.items.map((item) => item.id),
      );

      return updated;
    }, reorder);
  }

  async function mutateItem(itemId: string, optimistic: (item: Item) => Item, change: (current: T) => Promise<Item>) {
    const { snapshot, scope } = requireMutationSnapshot(pendingRequests.current.has(itemId));

    const original = snapshot.items.find((item) => item.id === itemId);

    if (!original) throw new Error("Item not found");

    const updated = optimistic(original);
    const token = Symbol();

    pendingRequests.current.set(itemId, token);
    setPendingItemIds(new Set(pendingRequests.current.keys()));

    requestVersion.current++;

    function withItem(current: T, replacement: Item): T {
      return { ...current, items: current.items.map((item) => (item.id === itemId ? replacement : item)) };
    }

    function replaceItem(replacement: Item) {
      setResult((previous) => {
        if (previous?.scope !== scope || !previous.data) return previous;

        return { ...previous, data: withItem(previous.data, replacement) };
      });
    }

    try {
      replaceItem(updated);

      const confirmed = await change(snapshot);

      if (pendingRequests.current.get(itemId) === token && isCacheCurrent()) {
        replaceItem(confirmed);

        const latest = confirmedData.current;

        if (latest) await persistConfirmed(withItem(latest, confirmed));
      }
    } catch (error) {
      if (pendingRequests.current.get(itemId) === token && isCacheCurrent()) {
        replaceItem(original);

        reconcileAfterFailure(error, scope);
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
    state: { refresh: requestRefresh, loading, refreshing, error, refreshError, userId, mutating, busy: mutating || readOnly },
    blocking: blocking || readOnly,
    pendingItemIds,
    mutate,
    insertItem,
    appendImportedItems,
    removeResourceItem,
    reorderResourceItems,
    mutateItem,
  };
}
