
import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

import { getSpaces } from "@/features/spaces/api";
import type { Space } from "@/features/spaces/api";

import { isConnectionError } from "@/lib/api";
import { readCache, writeCache, clearUserCache } from "@/lib/cache";
import { supabase } from "@/lib/supabase";

const CACHE_KEY = "spaces";
const RETRY_DELAYS = [5_000, 15_000, 30_000];

type SpacesResult = {
  userId: string;
  spaces: Space[] | null;
  refreshing: boolean;
  error: string | null;
  refreshError: string | null;
};

export function useSpaces() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [result, setResult] = useState<SpacesResult | null>(null);

  useEffect(() => {
    setResult(null);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      if (authLoading || !userId) return;

      let active = true;

      let retryIndex = 0;
      let retryTimer: ReturnType<typeof setTimeout> | undefined;

      const cached = readCache<Space[]>(userId, CACHE_KEY);
      const cachedSpaces = Array.isArray(cached?.data) ? cached.data : null;

      setResult({
        userId,
        spaces: cachedSpaces,
        refreshing: true,
        error: null,
        refreshError: null,
      });

      async function refreshSpaces() {
        try {
          const spaces = await getSpaces();

          if (!active) return;

          const { data, error } = await supabase.auth.getSession();

          if (!active) return;
          if (error) throw error;
          if (data.session?.user.id !== userId) return;

          writeCache(userId!, CACHE_KEY, spaces);

          setResult({
            userId: userId!,
            spaces,
            refreshing: false,
            error: null,
            refreshError: null,
          });
        } catch (error) {
          if (!active) return;

          const message = error instanceof Error ? error.message : "Could not load spaces";

          const retainCache = cachedSpaces !== null && isConnectionError(error);

          if (!isConnectionError(error)) {
            clearUserCache(userId!);
          }

          setResult({
            userId: userId!,
            spaces: retainCache ? cachedSpaces : null,
            refreshing: false,
            error: retainCache ? null : message,
            refreshError: retainCache ? message : null,
          });

          if (isConnectionError(error) && retryIndex < RETRY_DELAYS.length) {
            const delay = RETRY_DELAYS[retryIndex++];

            retryTimer = setTimeout(() => {
              if (active) {
                void refreshSpaces();
              }
            }, delay);
          }
        }
      }

      void refreshSpaces();

      return () => {
        active = false;
        clearTimeout(retryTimer);
      };
    }, [userId, authLoading]),
  );

  const current = !authLoading && userId && result?.userId === userId ? result : null;

  return {
    spaces: current?.spaces ?? [],
    loading:
      authLoading ||
      (!!userId &&
        (!current || (current.spaces === null && current.refreshing))),
    refreshing: current?.refreshing ?? false,
    error: current?.error ?? null,
    refreshError: current?.refreshError ?? null,
    userId,
    authLoading,
  };
}
