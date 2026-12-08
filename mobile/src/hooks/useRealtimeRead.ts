import { useCallback, useRef } from "react";

import { useRealtime, type ResourceChange } from "@/context/RealtimeContext";

import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";

import { cacheKeys } from "@/lib/cache";
import type { CachedReadHandle } from "@/lib/cachedRead";

const REFRESH_DELAY = 300;

function matchesChange(cacheKey: string, change: ResourceChange) {
  return (
    cacheKey === cacheKeys.recentResources ||
    cacheKey === cacheKeys.spaceResources(change.spaceId) ||
    cacheKey === cacheKeys.resource(change.type, change.resourceId)
  );
}

export function useRealtimeRead(
  cacheKey: string | null,
  startRead: () => CachedReadHandle | undefined,
  canRefresh?: () => boolean,
) {
  const { subscribe } = useRealtime();
  const currentRead = useRef<CachedReadHandle | undefined>(undefined);

  useForegroundFocusEffect(
    useCallback(() => {
      if (!cacheKey) return;

      let read: CachedReadHandle | undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;

      function queueRefresh() {
        if (timer !== undefined) return;

        timer = setTimeout(refresh, REFRESH_DELAY);
      }

      function refresh() {
        timer = undefined;

        if (read?.isReading() || canRefresh?.() === false) {
          queueRefresh();
          return;
        }

        read?.stop();

        read = startRead();
        currentRead.current = read;
      }

      const unsubscribe = subscribe((change) => {
        if (matchesChange(cacheKey, change)) {
          queueRefresh();
        }
      });

      refresh();

      return () => {
        unsubscribe();
        clearTimeout(timer);
        read?.stop();

        if (currentRead.current === read) {
          currentRead.current = undefined;
        }
      };
    }, [cacheKey, startRead, canRefresh, subscribe]),
  );

  return useCallback(() => currentRead.current?.isReading() ?? false, []);
}
