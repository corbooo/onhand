
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";

import {
  createSpaceResource,
  deleteSpaceResource,
  getSpaceResources,
  renameSpaceResource,
} from "@/features/spaces/api";

import type { ResourceType, SpaceResource } from "@/features/spaces/api";

import { isConnectionError } from "@/lib/api";
import { readCache, writeCache, removeCache } from "@/lib/cache";
import { createReadRetry } from "@/lib/retry";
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

  const loading = authLoading || (!!scope && (!current || (current.resources === null && refreshing)));

  const busy = mutating || refreshing || refreshError !== null;

  useEffect(() => {
    const version = ++requestScope.current;

    setResult(null);
    setMutating(false);
    mutationLock.current = false;

    if (!scope || !userId || !spaceId) return;

    const retry = createReadRetry();

    const cached = readCache<SpaceResource[]>(userId, cacheKey);
    const cachedResources = Array.isArray(cached?.data) ? cached.data : null;

    setResult({
      scope,
      resources: cachedResources,
      refreshing: true,
      error: null,
      refreshError: null,
    });

    async function refreshResources() {
      try {
        const resources = await getSpaceResources(spaceId!);

        if (requestScope.current !== version) return;

        const { data, error } = await supabase.auth.getSession();

        if (requestScope.current !== version) return;
        if (error) throw error;
        if (data.session?.user.id !== userId) return;

        writeCache(userId!, cacheKey, resources);

        setResult({
          scope: scope!,
          resources,
          refreshing: false,
          error: null,
          refreshError: null,
        });
      } catch (error) {
        if (requestScope.current !== version) return;

        const message = error instanceof Error ? error.message : "Could not load resources";

        const connectionError = isConnectionError(error);
        const retainCache = cachedResources !== null && connectionError;

        if (!connectionError) {
          removeCache(userId!, cacheKey);
        }

        setResult({
          scope: scope!,
          resources: retainCache ? cachedResources : null,
          refreshing: false,
          error: retainCache ? null : message,
          refreshError: retainCache ? message : null,
        });

        retry.schedule(error, () => {
          if (requestScope.current === version) {
            void refreshResources();
          }
        });
      }
    }

    void refreshResources();

    return () => {
      requestScope.current++;
      retry.cancel();
    };
  }, [scope, userId, spaceId, cacheKey]);

  async function mutateResources(
    change: (current: SpaceResource[]) => Promise<SpaceResource[]>,
  ) {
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

  async function saveResource(
    target: ResourceType | SpaceResource,
    name: string,
  ) {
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
      }

      return current.map((resource) =>
        resource.id === saved.id && resource.type === saved.type
          ? saved
          : resource,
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
      }

      return current.filter(
        (item) =>
          item.id !== resource.id || item.type !== resource.type,
      );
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
