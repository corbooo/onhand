import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";

import { useCacheRevision } from "@/hooks/useCacheRevision";
import { useRealtimeRead } from "@/hooks/useRealtimeRead";

import { getCacheRevision, writeCache } from "@/lib/cache";
import { startCachedRead, type CachedReadState } from "@/lib/cachedRead";

type CollectionResult<T> = CachedReadState<T[]> & { scope: string };

export function useCachedCollection<T>(cacheKey: string | null, load: () => Promise<T[]>, onConfirmed?: (userId: string, data: T[]) => void) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;
  const cacheRevision = useCacheRevision(userId);
  const scope = !authLoading && userId && cacheKey ? `${userId}:${cacheKey}:${cacheRevision}` : null;

  const [result, setResult] = useState<CollectionResult<T> | null>(null);

  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => {
    setRevision((current) => current + 1);
  }, []);

  useEffect(() => {
    setResult(null);
  }, [scope]);

  useRealtimeRead(
    scope ? cacheKey : null,
    useCallback(() => {
      if (!scope || !userId || !cacheKey) return;

      return startCachedRead<T[]>({
        userId,
        cacheKey,
        cacheRevision,
        load,
        isValid: Array.isArray,
        onState: (state) => setResult({ ...state, scope }),
        onConfirmed: (data) => onConfirmed?.(userId, data),
      });
    }, [scope, userId, cacheKey, cacheRevision, load, revision, onConfirmed]),
  );

  const current = result?.scope === scope ? result : null;

  function replaceData(data: T[]) {
    if (!scope || !userId || !cacheKey || getCacheRevision(userId) !== cacheRevision) return;

    writeCache(userId, cacheKey, data);

    setResult((previous) => (previous?.scope === scope ? { ...previous, data } : previous));
  }

  return {
    data: current?.data ?? [],
    loading: authLoading || (!!scope && (!current || (current.data === null && current.refreshing))),
    refreshing: current?.refreshing ?? false,
    error: current?.error ?? null,
    refreshError: current?.refreshError ?? null,
    userId,
    authLoading,
    refresh,
    replaceData,
  };
}
