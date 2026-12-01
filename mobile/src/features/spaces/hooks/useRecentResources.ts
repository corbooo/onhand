import { getRecentResources } from "@/features/spaces/api";
import { useCachedCollection } from "@/hooks/useCachedCollection";
import { cacheKeys } from "@/lib/cache";

export function useRecentResources() {
  const { data: resources, ...state } = useCachedCollection(cacheKeys.recentResources, getRecentResources);

  return { resources, ...state };
}
