import { ApiError, isConnectionError } from "@/lib/api";
import { readCache, writeCache, removeCache, getCacheRevision } from "@/lib/cache";
import { getErrorMessage } from "@/lib/errors";
import { createReadRetry } from "@/lib/retry";
import { supabase } from "@/lib/supabase";

export type CachedReadState<T> = {
  data: T | null;
  refreshing: boolean;
  error: string | null;
  refreshError: string | null;
};

export type CachedReadHandle = {
  stop: () => void;
  isReading: () => boolean;
};

type CachedReadOptions<T> = {
  userId: string;
  cacheKey: string;
  cacheRevision: number;
  load: () => Promise<T>;
  isValid: (data: T) => boolean;
  onState: (state: CachedReadState<T>) => void;
  onConfirmed?: (data: T) => void;
  isCurrent?: () => boolean;
};

export function startCachedRead<T>({
  userId,
  cacheKey,
  cacheRevision,
  load,
  isValid,
  onState,
  onConfirmed,
  isCurrent,
}: CachedReadOptions<T>) {
  let active = true;
  let reading = false;

  const retry = createReadRetry();

  function canUpdate() {
    return active && getCacheRevision(userId) === cacheRevision && (isCurrent?.() ?? true);
  }

  if (!canUpdate()) {
    return {
      stop: () => {},
      isReading: () => false,
    };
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

    reading = true;

    try {
      const data = await load();

      if (!canUpdate()) return;

      if (!isValid(data)) throw new ApiError("Invalid response from the server.", 502);

      const { data: auth, error } = await supabase.auth.getSession();

      if (!canUpdate()) return;
      if (error) throw error;
      if (auth.session?.user.id !== userId) return;

      onConfirmed?.(data);
      if (!canUpdate()) return;
      writeCache(userId, cacheKey, data);

      onState({
        data,
        refreshing: false,
        error: null,
        refreshError: null,
      });
    } catch (error) {
      if (!canUpdate()) return;

      const message = getErrorMessage(error, "Could not load data");

      const connectionError = isConnectionError(error);
      const retainCache = cachedData !== null && connectionError;

      if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) {
        removeCache(userId, cacheKey);
      }

      onState({
        data: retainCache ? cachedData : null,
        refreshing: false,
        error: retainCache ? null : message,
        refreshError: retainCache ? message : null,
      });

      retry.schedule(error, () => void refresh());
    } finally {
      reading = false;
    }
  }

  void refresh();

  return {
    stop: () => {
      active = false;
      retry.cancel();
    },
    isReading: () => reading,
  };
}
