import { getSpaces } from "@/features/spaces/api";
import { useCachedCollection } from "@/hooks/useCachedCollection";
import { cacheKeys } from "@/lib/cache";

export function useSpaces() {
  const { data: spaces, ...state } = useCachedCollection(cacheKeys.spaces, getSpaces);

  return { spaces, ...state };
}
