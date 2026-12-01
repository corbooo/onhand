
import { isConnectionError } from "@/lib/api";
import { readCache, writeCache, removeCache } from "@/lib/cache";
import { createReadRetry } from "@/lib/retry";
import { supabase } from "@/lib/supabase";

export type CachedReadState<T> = {
  data: T | null;
  refreshing: boolean;
  error: string | null;
  refreshError: string | null;
};

type CachedReadOptions<T> = {
  userId: string;
  cacheKey: string;
  load: () => Promise<T>;
  isValid: (data: T) => boolean;
  onState: (state: CachedReadState<T>) => void;
  onConfirmed?: (data: T) => void;
  onInvalid?: () => void;
  isCurrent?: () => boolean;
};

export function startCachedRead<T>({
  userId,
  cacheKey,
  load,
  isValid,
  onState,
  onConfirmed,
  onInvalid,
  isCurrent,
}: CachedReadOptions<T>) {
  let active = true;

  const retry = createReadRetry();

  function canUpdate() {
    return active && (isCurrent?.() ?? true);
  }

  const cached = readCache<T>(userId, cacheKey);
  const cachedData = cached?.data != null && isValid(cached.data) ? cached.data : null;

  onState({
    data: cachedData,
    refreshing: true,
    error: null,
    refreshError: null,
  });

  async function refresh() {
    if (!canUpdate()) return;

    try {
      const data = await load();

      if (!canUpdate()) return;

      const { data: auth, error } = await supabase.auth.getSession();

      if (!canUpdate()) return;
      if (error) throw error;
      if (auth.session?.user.id !== userId) return;

      onConfirmed?.(data);
      writeCache(userId, cacheKey, data);

      onState({
        data,
        refreshing: false,
        error: null,
        refreshError: null,
      });
    } catch (error) {
      if (!canUpdate()) return;

      const message = error instanceof Error ? error.message : "Could not load data";

      const connectionError = isConnectionError(error);
      const retainCache = cachedData !== null && connectionError;

      if (!connectionError) {
        if (onInvalid) {
          onInvalid();
        } else {
          removeCache(userId, cacheKey);
        }
      }

      onState({
        data: retainCache ? cachedData : null,
        refreshing: false,
        error: retainCache ? null : message,
        refreshError: retainCache ? message : null,
      });

      retry.schedule(error, () => void refresh());
    }
  }

  void refresh();

  return () => {
    active = false;
    retry.cancel();
  };
}
