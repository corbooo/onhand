import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";

import {
  createSpaceResource,
  deleteSpaceResource,
  getSpaceResources,
  renameSpaceResource,
} from "@/features/spaces/api";

import type { ResourceType, SpaceResource } from "@/features/spaces/api";

import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";

import { writeCache, removeCache } from "@/lib/cache";
import { startCachedRead } from "@/lib/cachedRead";
import { supabase } from "@/lib/supabase";

type ResourcesResult = {
  scope: string;
  resources: SpaceResource[] | null;
  refreshing: boolean;
  error: string | null;
  refreshError: string | null;
};

export function useSpaceResources(spaceId: string | undefined) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const cacheKey = `space:${spaceId}:resources`;
  const scope = !authLoading && userId && spaceId ? `${userId}:${spaceId}` : null;

  const [result, setResult] = useState<ResourcesResult | null>(null);
  const [mutating, setMutating] = useState(false);

  const requestScope = useRef(0);
  const mutationLock = useRef(false);

  const current = result?.scope === scope ? result : null;

  const resources = current?.resources ?? [];
  const refreshing = current?.refreshing ?? false;
  const error = current?.error ?? null;
  const refreshError = current?.refreshError ?? null;

  const loading =
    authLoading || (!!scope && (!current || (current.resources === null && refreshing)));

  const busy = mutating || refreshing || refreshError !== null;

  useEffect(() => {
    requestScope.current++;

    setResult(null);
    setMutating(false);
    mutationLock.current = false;

    return () => {
      requestScope.current++;
    };
  }, [scope]);

  useForegroundFocusEffect(
    useCallback(() => {
      if (!scope || !userId || !spaceId || mutationLock.current) return;

      const version = requestScope.current;

      return startCachedRead<SpaceResource[]>({
        userId,
        cacheKey,
        load: () => getSpaceResources(spaceId),
        isValid: Array.isArray,
        isCurrent: () => requestScope.current === version,
        onState: ({ data, ...state }) => {
          setResult({
            ...state,
            scope,
            resources: data,
          });
        },
      });
    }, [scope, userId, spaceId, cacheKey]),
  );

  async function mutateResources(change: (current: SpaceResource[]) => Promise<SpaceResource[]>) {
    if (
      !scope ||
      !userId ||
      !current?.resources ||
      loading ||
      error ||
      busy ||
      mutationLock.current
    ) {
      throw new Error("Space is not ready");
    }

    const version = requestScope.current;

    mutationLock.current = true;
    setMutating(true);

    try {
      const updated = await change(current.resources);

      if (requestScope.current !== version) return;

      const { data, error } = await supabase.auth.getSession();

      if (requestScope.current !== version) return;
      if (error) throw error;
      if (data.session?.user.id !== userId) return;

      writeCache(userId, cacheKey, updated);

      setResult({
        scope,
        resources: updated,
        refreshing: false,
        error: null,
        refreshError: null,
      });
    } finally {
      if (requestScope.current === version) {
        mutationLock.current = false;
        setMutating(false);
      }
    }
  }

  async function saveResource(target: ResourceType | SpaceResource, name: string) {
    if (!spaceId) throw new Error("Space is not ready");

    if (typeof target !== "string" && target.space_id !== spaceId) {
      throw new Error("Resource belongs to another Space");
    }

    return mutateResources(async (current) => {
      if (typeof target === "string") {
        const created = await createSpaceResource(spaceId, target, name);
        return [...current, created];
      }

      const saved = {
        ...target,
        ...(await renameSpaceResource(target, name)),
      };

      if (userId) {
        removeCache(userId, `${saved.type}:${saved.id}`);
        removeCache(userId, "recent-resources");
      }

      return current.map((resource) =>
        resource.id === saved.id && resource.type === saved.type ? saved : resource,
      );
    });
  }

  async function removeResource(resource: SpaceResource) {
    if (resource.space_id !== spaceId) {
      throw new Error("Resource belongs to another Space");
    }

    return mutateResources(async (current) => {
      await deleteSpaceResource(resource);

      if (userId) {
        removeCache(userId, `${resource.type}:${resource.id}`);
        removeCache(userId, "recent-resources");
      }

      return current.filter((item) => item.id !== resource.id || item.type !== resource.type);
    });
  }

  return {
    resources,
    loading,
    refreshing,
    error,
    refreshError,
    busy,
    saveResource,
    removeResource,
  };
}
