import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";

import {
  createSpaceResource,
  deleteSpaceResource,
  getSpaceResources,
  renameSpaceResource,
} from "@/features/spaces/api";

import type { ResourceType, SpaceResource } from "@/features/spaces/api";

export function useSpaceResources(spaceId: string | undefined) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [resources, setResources] = useState<SpaceResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const requestScope = useRef(0);

  useEffect(() => {
    const scope = ++requestScope.current;

    setResources([]);
    setError(null);
    setBusy(false);

    if (authLoading || !userId || !spaceId) {
      setLoading(authLoading);
      return;
    }

    setLoading(true);

    getSpaceResources(spaceId)
      .then((data) => {
        if (requestScope.current === scope) {
          setResources(data);
        }
      })
      .catch((error) => {
        if (requestScope.current === scope) {
          setError(error instanceof Error ? error.message : "Could not load resources");
        }
      })
      .finally(() => {
        if (requestScope.current === scope) {
          setLoading(false);
        }
      });

    return () => {
      requestScope.current++;
    };
  }, [spaceId, userId, authLoading]);

  async function saveResource(target: ResourceType | SpaceResource, name: string) {
    if (!spaceId || !userId || loading || error || busy) {
      throw new Error("Space is not ready");
    }

    if (typeof target !== "string" && target.space_id !== spaceId) {
      throw new Error("Resource belongs to another Space");
    }

    const scope = requestScope.current;
    setBusy(true);

    try {
      const saved =
        typeof target === "string"
          ? await createSpaceResource(spaceId, target, name)
          : { ...target, ...(await renameSpaceResource(target, name)) };

      if (requestScope.current === scope) {
        setResources((current) =>
          typeof target === "string"
            ? [...current, saved]
            : current.map((resource) =>
                resource.id === saved.id && resource.type === saved.type ? saved : resource,
              ),
        );
      }
    } finally {
      if (requestScope.current === scope) {
        setBusy(false);
      }
    }
  }

  async function removeResource(resource: SpaceResource) {
    if (!userId || loading || error || busy || resource.space_id !== spaceId) {
      throw new Error("Space is not ready");
    }

    const scope = requestScope.current;
    setBusy(true);

    try {
      await deleteSpaceResource(resource);

      if (requestScope.current === scope) {
        setResources((current) =>
          current.filter((item) => item.id !== resource.id || item.type !== resource.type),
        );
      }
    } finally {
      if (requestScope.current === scope) {
        setBusy(false);
      }
    }
  }

  return {
    resources,
    loading,
    error,
    busy,
    saveResource,
    removeResource,
  };
}
