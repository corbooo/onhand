import { getSpaces } from "@/features/spaces/api";
import { useCachedCollection } from "@/hooks/useCachedCollection";
import { cacheKeys, reconcileSpaceCache } from "@/lib/cache";

export function useSpaces() {
  const { data: spaces, ...state } = useCachedCollection(cacheKeys.spaces, getSpaces, reconcileSpaceCache);

  return { spaces, ...state };
}
