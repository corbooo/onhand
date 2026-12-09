import { useCallback, useSyncExternalStore } from "react";

import { getCacheRevision, subscribeCacheRevision } from "@/lib/cache";

export function useCacheRevision(userId?: string) {
  const getSnapshot = useCallback(() => getCacheRevision(userId), [userId]);

  return useSyncExternalStore(subscribeCacheRevision, getSnapshot, getSnapshot);
}
