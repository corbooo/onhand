import { useRef, useState } from "react";

import { getPinnedResources, setResourcePinned, type SpaceResource } from "@/features/spaces/api";
import { useCachedCollection } from "@/hooks/useCachedCollection";
import { cacheKeys } from "@/lib/cache";
import { getErrorMessage } from "@/lib/errors";

export function usePinnedResources() {
  const { data: resources, ...state } = useCachedCollection(cacheKeys.pinnedResources, getPinnedResources);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const mutationLock = useRef(false);

  const busy = !state.userId || state.loading || state.refreshing || !!state.error || !!state.refreshError || mutating;

  function isPinned(resource: SpaceResource) {
    return resources.some((item) => item.id === resource.id && item.type === resource.type);
  }

  async function togglePin(resource: SpaceResource) {
    if (busy || mutationLock.current) return;

    mutationLock.current = true;
    setMutating(true);
    setMutationError(null);

    try {
      const pinned = !isPinned(resource);

      await setResourcePinned(resource, pinned);

      state.replaceData(pinned ? [...resources, resource] : resources.filter((item) => item.id !== resource.id || item.type !== resource.type));
    } catch (error) {
      setMutationError(getErrorMessage(error, "Could not update pin"));
    } finally {
      state.refresh();
      mutationLock.current = false;
      setMutating(false);
    }
  }

  return { resources, ...state, busy, mutating, mutationError, isPinned, togglePin };
}
