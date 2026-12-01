
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { getSpaces } from "@/features/spaces/api";
import type { Space } from "@/features/spaces/api";

import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";

import { clearUserCache } from "@/lib/cache";
import { startCachedRead } from "@/lib/cachedRead";
import type { CachedReadState } from "@/lib/cachedRead";

type SpacesResult = CachedReadState<Space[]> & {
  userId: string;
};

export function useSpaces() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [result, setResult] = useState<SpacesResult | null>(null);

  useEffect(() => {
    setResult(null);
  }, [userId]);

  useForegroundFocusEffect(
    useCallback(() => {
      if (authLoading || !userId) return;

      return startCachedRead<Space[]>({
        userId,
        cacheKey: "spaces",
        load: getSpaces,
        isValid: Array.isArray,
        onState: (state) => setResult({ ...state, userId }),
        onInvalid: () => clearUserCache(userId),
      });
    }, [userId, authLoading]),
  );

  const current = !authLoading && userId && result?.userId === userId ? result : null;

  return {
    spaces: current?.data ?? [],
    loading:
      authLoading ||
      (!!userId &&
        (!current || (current.data === null && current.refreshing))),
    refreshing: current?.refreshing ?? false,
    error: current?.error ?? null,
    refreshError: current?.refreshError ?? null,
    userId,
    authLoading,
  };
}
