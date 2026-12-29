import { useCallback, useRef } from "react";

import { useRealtime, type RealtimeEvent } from "@/context/RealtimeContext";

import { useForegroundEffect, useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";

import { cacheKeys } from "@/lib/cache";
import type { CachedReadHandle } from "@/lib/cachedRead";

const REFRESH_DELAY = 300;

export const liveReadKeys = {
  members: (spaceId: string) => `space:${spaceId}:members`,
  invitations: (spaceId: string) => `space:${spaceId}:invitations`,
};

function matchesChange(readKey: string, change: RealtimeEvent) {
  if (change.type === "resync") return true;
  if (change.type === "pins") return readKey === cacheKeys.pinnedResources || readKey === cacheKeys.recentResources;
  if (change.type === "invitations") return readKey === liveReadKeys.invitations(change.spaceId);

  if (change.type === "space") {
    return (
      readKey === cacheKeys.spaces ||
      readKey === cacheKeys.recentResources ||
      readKey === cacheKeys.pinnedResources ||
      readKey === cacheKeys.spaceResources(change.spaceId) ||
      readKey === liveReadKeys.members(change.spaceId) ||
      readKey.startsWith("list:") ||
      readKey.startsWith("inventory:")
    );
  }

  return (
    readKey === cacheKeys.recentResources ||
    (change.summaryChanged !== false && readKey === cacheKeys.spaceResources(change.spaceId)) ||
    (change.summaryChanged !== false && readKey === cacheKeys.pinnedResources) ||
    readKey === cacheKeys.resource(change.type, change.resourceId) ||
    change.linkedListIds?.some((id) => readKey === cacheKeys.resource("list", id)) === true ||
    change.linkedInventoryIds?.some((id) => readKey === cacheKeys.resource("inventory", id)) === true
  );
}

function useReadSubscription(
  readKey: string | null,
  startRead: () => CachedReadHandle | undefined,
  canRefresh?: () => boolean,
  relatedReadKey?: string,
) {
  const { subscribe } = useRealtime();
  const currentRead = useRef<CachedReadHandle | undefined>(undefined);
  const refreshRequest = useRef<(() => void) | null>(null);

  const effect = useCallback(() => {
    if (!readKey) return;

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

    refreshRequest.current = queueRefresh;

    const unsubscribe = subscribe((change) => {
      if (matchesChange(readKey, change) || (relatedReadKey && matchesChange(relatedReadKey, change))) {
        queueRefresh();
      }
    });

    refresh();

    return () => {
      if (refreshRequest.current === queueRefresh) {
        refreshRequest.current = null;
      }

      unsubscribe();
      clearTimeout(timer);
      read?.stop();

      if (currentRead.current === read) {
        currentRead.current = undefined;
      }
    };
  }, [readKey, startRead, canRefresh, relatedReadKey, subscribe]);

  return {
    effect,
    isReading: useCallback(() => currentRead.current?.isReading() ?? false, []),
    requestRefresh: useCallback(() => refreshRequest.current?.(), []),
  };
}

export function useRealtimeRead(...args: Parameters<typeof useReadSubscription>) {
  const { effect, ...reader } = useReadSubscription(...args);
  useForegroundFocusEffect(effect);
  return reader;
}

export function useForegroundRealtimeRead(...args: Parameters<typeof useReadSubscription>) {
  const { effect, ...reader } = useReadSubscription(...args);
  useForegroundEffect(effect);
  return reader;
}
