import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";
import { startCachedRead, type CachedReadState } from "@/lib/cachedRead";

type CollectionResult<T> = CachedReadState<T[]> & {
  scope: string;
};

export function useCachedCollection<T>(cacheKey: string | null, load: () => Promise<T[]>) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;
  const scope = !authLoading && userId && cacheKey ? `${userId}:${cacheKey}` : null;

  const [result, setResult] = useState<CollectionResult<T> | null>(null);

  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => {
    setRevision((current) => current + 1);
  }, []);

  useEffect(() => {
    setResult(null);
  }, [scope]);

  useForegroundFocusEffect(
    useCallback(() => {
      if (!scope || !userId || !cacheKey) return;

      return startCachedRead<T[]>({
        userId,
        cacheKey,
        load,
        isValid: Array.isArray,
        onState: (state) => setResult({ ...state, scope }),
      });
    }, [scope, userId, cacheKey, load, revision]),
  );

  const current = result?.scope === scope ? result : null;

  return {
    data: current?.data ?? [],
    loading: authLoading || (!!scope && (!current || (current.data === null && current.refreshing))),
    refreshing: current?.refreshing ?? false,
    error: current?.error ?? null,
    refreshError: current?.refreshError ?? null,
    userId,
    authLoading,
    refresh,
  };
}
