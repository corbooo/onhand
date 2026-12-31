import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { useRealtime } from "@/context/RealtimeContext";

import {
  createSpaceResource,
  deleteSpaceResource,
  getSpaceResources,
  reorderSpaceResources,
  renameSpaceResource,
  type ResourceType,
  type SpaceResource,
} from "@/features/spaces/api";

import { useCacheRevision } from "@/hooks/useCacheRevision";
import { useRealtimeRead } from "@/hooks/useRealtimeRead";

import { shouldReconcileMutation } from "@/lib/api";
import { cacheKeys, readCache, removeCache, writeCache, getCacheRevision } from "@/lib/cache";
import { startCachedRead, type CachedReadState } from "@/lib/cachedRead";
import { supabase } from "@/lib/supabase";

type ResourcesResult = CachedReadState<SpaceResource[]> & { scope: string };

function syncResourceCache(userId: string, resource: SpaceResource, name: string | null) {
  removeCache(userId, cacheKeys.resource(resource.type, resource.id));

  for (const key of [cacheKeys.recentResources, cacheKeys.pinnedResources]) {
    const cached = readCache<SpaceResource[]>(userId, key);
    if (!Array.isArray(cached?.data)) continue;

    const matches = (item: SpaceResource) => item.id === resource.id && item.type === resource.type;
    if (!cached.data.some(matches)) continue;

    const updated =
      name === null ? cached.data.filter((item) => !matches(item)) : cached.data.map((item) => (matches(item) ? { ...item, name } : item));

    writeCache(userId, key, updated);
  }
}

export function useSpaceResources(spaceId: string | undefined) {
  const { session, loading: authLoading } = useAuth();
  const { notify } = useRealtime();
  const userId = session?.user.id;
  const cacheRevision = useCacheRevision(userId);
  const cacheKey = spaceId ? cacheKeys.spaceResources(spaceId) : "";
  const scope = !authLoading && userId && spaceId ? `${userId}:${cacheKey}:${cacheRevision}` : null;

  const [result, setResult] = useState<ResourcesResult | null>(null);
  const [mutating, setMutating] = useState(false);

  const requestScope = useRef(0);
  const mutationLock = useRef(false);
  const recoveryRequired = useRef(false);

  const current = result?.scope === scope ? result : null;
  const data = current?.data ?? null;
  const refreshing = current?.refreshing ?? false;
  const error = current?.error ?? null;
  const refreshError = current?.refreshError ?? null;

  const loading = authLoading || (!!scope && (!current || (data === null && refreshing)));
  const busy = mutating || refreshing || refreshError !== null;

  useEffect(() => {
    requestScope.current++;

    setResult(null);
    setMutating(false);
    mutationLock.current = false;
    recoveryRequired.current = false;

    return () => {
      requestScope.current++;
    };
  }, [scope]);

  const { isReading, requestRefresh } = useRealtimeRead(
    scope ? cacheKey : null,
    useCallback(() => {
      if (!scope || !userId || !spaceId) return;

      const version = requestScope.current;

      return startCachedRead({
        userId,
        cacheKey,
        cacheRevision,
        load: () => getSpaceResources(spaceId),
        isValid: Array.isArray,
        isCurrent: () => requestScope.current === version,
        onState: (state) => setResult({ ...state, scope }),
        onConfirmed: () => {
          recoveryRequired.current = false;
        },
      });
    }, [scope, userId, cacheKey, cacheRevision, spaceId]),
    useCallback(() => !mutationLock.current, []),
  );

  async function mutateResources(change: (current: SpaceResource[]) => Promise<SpaceResource[]>, onConfirmed?: (userId: string) => void) {
    if (!scope || !userId || !data || loading || error || busy || mutationLock.current || recoveryRequired.current)
      throw new Error("Space is not ready");

    if (isReading()) throw new Error("Space is refreshing");

    const isCacheCurrent = () => getCacheRevision(userId) === cacheRevision;
    if (!isCacheCurrent()) throw new Error("Space is no longer ready");

    const version = requestScope.current;

    mutationLock.current = true;
    setMutating(true);

    try {
      const updated = await change(data);

      if (requestScope.current !== version || !isCacheCurrent()) return;

      setResult({ scope, data: updated, refreshing: false, error: null, refreshError: null });

      try {
        const { data: auth, error } = await supabase.auth.getSession();

        if (requestScope.current !== version || !isCacheCurrent() || error || auth.session?.user.id !== userId) return;

        writeCache(userId, cacheKey, updated);
        onConfirmed?.(userId);
      } catch {
        console.warn("Could not persist confirmed resources");
      }
    } catch (error) {
      if (requestScope.current === version && isCacheCurrent() && shouldReconcileMutation(error)) {
        recoveryRequired.current = true;

        setResult((previous) => (previous?.scope === scope ? { ...previous, refreshing: true } : previous));

        requestRefresh();
      }

      throw error;
    } finally {
      if (requestScope.current === version) {
        mutationLock.current = false;
        setMutating(false);
      }
    }
  }

  function saveResource(target: ResourceType | SpaceResource, name: string) {
    if (!spaceId) throw new Error("Space is not ready");

    if (typeof target === "string") {
      return mutateResources(async (current) => {
        const created = await createSpaceResource(spaceId, target, name);
        return [...current, created];
      });
    }

    if (target.space_id !== spaceId) throw new Error("Resource belongs to another space");

    return mutateResources(
      async (current) => {
        const saved = { ...target, ...(await renameSpaceResource(target, name)) };

        return current.map((resource) => (resource.id === saved.id && resource.type === saved.type ? saved : resource));
      },
      (userId) => {
        syncResourceCache(userId, target, name.trim());
        notify({ type: "pins" });
      },
    );
  }

  function reorderResources(resources: SpaceResource[]) {
    if (!spaceId) throw new Error("Space is not ready");

    return mutateResources(async () => {
      await reorderSpaceResources(spaceId, resources);

      return resources;
    });
  }

  function removeResource(resource: SpaceResource) {
    if (resource.space_id !== spaceId) throw new Error("Resource belongs to another space");

    return mutateResources(
      async (current) => {
        await deleteSpaceResource(resource);

        return current.filter((item) => item.id !== resource.id || item.type !== resource.type);
      },
      (userId) => {
        syncResourceCache(userId, resource, null);
        notify({ type: "pins" });
      },
    );
  }

  return {
    refresh: requestRefresh,
    resources: data ?? [],
    loading,
    refreshing,
    error,
    refreshError,
    busy,
    mutating,
    saveResource,
    reorderResources,
    removeResource,
  };
}
