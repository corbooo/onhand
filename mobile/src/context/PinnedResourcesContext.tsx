import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { useAuth } from "@/context/AuthContext";
import { useRealtime } from "@/context/RealtimeContext";
import { getPinnedResources, setResourcePinned, type SpaceResource } from "@/features/spaces/api";
import { useCacheRevision } from "@/hooks/useCacheRevision";
import { useForegroundRealtimeRead } from "@/hooks/useRealtimeRead";
import { cacheKeys, getCacheRevision, writeCache } from "@/lib/cache";
import { startCachedRead, type CachedReadState } from "@/lib/cachedRead";
import { getErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";

type PinResult = CachedReadState<SpaceResource[]> & { scope: string };

function usePinState() {
  const { session, loading: authLoading } = useAuth();
  const { notify } = useRealtime();
  const userId = session?.user.id;
  const cacheRevision = useCacheRevision(userId);
  const scope = !authLoading && userId ? `${userId}:${cacheRevision}` : null;
  const [result, setResult] = useState<PinResult | null>(null);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const mutationLock = useRef(false);
  const requestScope = useRef(0);

  useEffect(() => {
    requestScope.current++;
    mutationLock.current = false;
    setResult(null);
    setMutating(false);
    setMutationError(null);
    return () => {
      requestScope.current++;
    };
  }, [scope]);

  const { isReading } = useForegroundRealtimeRead(
    scope ? cacheKeys.pinnedResources : null,
    useCallback(() => {
      if (!scope || !userId) return;
      return startCachedRead({
        userId,
        cacheKey: cacheKeys.pinnedResources,
        cacheRevision,
        load: getPinnedResources,
        isValid: Array.isArray,
        onState: (state) => setResult({ ...state, scope }),
      });
    }, [scope, userId, cacheRevision]),
    useCallback(() => !mutationLock.current, []),
  );

  const current = result?.scope === scope ? result : null;
  const resources = current?.data ?? [];
  const loading = authLoading || (!!scope && (!current || (current.data === null && current.refreshing)));
  const refreshing = current?.refreshing ?? false;
  const error = current?.error ?? null;
  const refreshError = current?.refreshError ?? null;
  const busy = !scope || loading || refreshing || !!error || !!refreshError || mutating;

  function isPinned(resource: SpaceResource) {
    return resources.some((item) => item.id === resource.id && item.type === resource.type);
  }

  async function togglePin(resource: SpaceResource) {
    if (!scope || !userId || busy || mutationLock.current || isReading() || getCacheRevision(userId) !== cacheRevision) return;

    const version = requestScope.current;
    const isCurrent = () => requestScope.current === version && getCacheRevision(userId) === cacheRevision;
    mutationLock.current = true;
    setMutating(true);
    setMutationError(null);

    try {
      const data = await setResourcePinned(resource, !isPinned(resource));
      if (!isCurrent()) return;
      if (!Array.isArray(data)) throw new Error("Invalid pin response.");
      const { data: auth, error } = await supabase.auth.getSession();
      if (!isCurrent()) return;
      if (error) throw error;
      if (auth.session?.user.id !== userId) return;

      writeCache(userId, cacheKeys.pinnedResources, data);
      setResult({ scope, data, refreshing: false, error: null, refreshError: null });
    } catch (error) {
      if (isCurrent()) {
        setMutationError(getErrorMessage(error, "Could not update pin"));
        setResult((previous) => (previous?.scope === scope ? { ...previous, refreshing: true } : previous));
      }
    } finally {
      if (requestScope.current === version) {
        mutationLock.current = false;
        setMutating(false);
        if (isCurrent()) notify({ type: "pins" });
      }
    }
  }

  return { resources, loading, refreshing, error, refreshError, busy, message: mutationError ?? error ?? refreshError, isPinned, togglePin };
}

const PinnedResourcesContext = createContext<ReturnType<typeof usePinState> | null>(null);

export function PinnedResourcesProvider({ children }: { children: ReactNode }) {
  const pins = usePinState();
  return <PinnedResourcesContext.Provider value={pins}>{children}</PinnedResourcesContext.Provider>;
}

export function usePinnedResources() {
  const pins = useContext(PinnedResourcesContext);
  if (!pins) throw new Error("usePinnedResources must be used inside PinnedResourcesProvider");
  return pins;
}
