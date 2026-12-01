import { useCallback, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";

import { getRecentResources } from "@/features/spaces/api";
import type { RecentResource } from "@/features/spaces/api";

import { startCachedRead } from "@/lib/cachedRead";
import type { CachedReadState } from "@/lib/cachedRead";

type RecentResourcesResult = CachedReadState<RecentResource[]> & {
  userId: string;
};

export function useRecentResources() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [result, setResult] = useState<RecentResourcesResult | null>(null);

  useForegroundFocusEffect(
    useCallback(() => {
      if (authLoading || !userId) return;

      return startCachedRead<RecentResource[]>({
        userId,
        cacheKey: "recent-resources",
        load: getRecentResources,
        isValid: Array.isArray,
        onState: (state) => setResult({ ...state, userId }),
      });
    }, [userId, authLoading]),
  );

  const current = !authLoading && userId && result?.userId === userId ? result : null;

  return {
    resources: current?.data ?? [],
    loading:
      authLoading || (!!userId && (!current || (current.data === null && current.refreshing))),
    refreshing: current?.refreshing ?? false,
    error: current?.error ?? null,
    refreshError: current?.refreshError ?? null,
  };
}
