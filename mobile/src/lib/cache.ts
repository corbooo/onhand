import type { ResourceType } from "@/types/resources";
import "expo-sqlite/localStorage/install";

type CacheEntry<T> = { data: T; updatedAt: number };

const CACHE_PREFIX = "onhand:cache:v2";

const cacheRevisions = new Map<string, number>();
const cacheListeners = new Set<() => void>();

export function getCacheRevision(userId?: string) {
  return userId ? (cacheRevisions.get(userId) ?? 0) : 0;
}

export function subscribeCacheRevision(listener: () => void) {
  cacheListeners.add(listener);

  return () => {
    cacheListeners.delete(listener);
  };
}

function advanceCacheRevision(userId: string) {
  cacheRevisions.set(userId, getCacheRevision(userId) + 1);

  cacheListeners.forEach((listener) => listener());
}

export const cacheKeys = {
  spaces: "spaces",
  recentResources: "recent-resources",
  pinnedResources: "pinned-resources",
  spaceResources: (spaceId: string) => `space:${spaceId}:resources`,
  resource: (type: ResourceType, id: string) => `${type}:${id}`,
} as const;

function getUserPrefix(userId: string) {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;

  return `${CACHE_PREFIX}:${apiUrl}:${supabaseUrl}:${userId}:`;
}

function getCacheKey(userId: string, key: string) {
  return `${getUserPrefix(userId)}${key}`;
}

export function writeCache<T>(userId: string, key: string, data: T) {
  const entry: CacheEntry<T> = { data, updatedAt: Date.now() };

  try {
    localStorage.setItem(getCacheKey(userId, key), JSON.stringify(entry));
  } catch {
    console.warn("Could not write cache");
  }
}

export function readCache<T>(userId: string, key: string): CacheEntry<T> | null {
  try {
    const raw = localStorage.getItem(getCacheKey(userId, key));

    if (raw === null) return null;

    return JSON.parse(raw) as CacheEntry<T>;
  } catch {
    console.warn("Could not read cache");
    return null;
  }
}

export function removeCache(userId: string, key: string) {
  try {
    localStorage.removeItem(getCacheKey(userId, key));
  } catch {
    console.warn("Could not remove cache");
  }
}

export function clearUserCache(userId: string) {
  const prefix = getUserPrefix(userId);

  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);

      if (key?.startsWith(prefix)) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    console.warn("Could not clear user cache");
  }

  advanceCacheRevision(userId);
}

function pruneSpaceCache(userId: string, shouldRemove: (spaceId: string) => boolean) {
  const prefix = getUserPrefix(userId);
  let removed = false;

  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);

      if (!key?.startsWith(prefix)) continue;

      const cacheKey = key.slice(prefix.length);

      const spaceMatch = /^space:([^:]+):resources$/.exec(cacheKey);

      if (spaceMatch) {
        if (shouldRemove(spaceMatch[1])) {
          removeCache(userId, cacheKey);
          removed = true;
        }

        continue;
      }

      if (cacheKey.startsWith("list:") || cacheKey.startsWith("inventory:")) {
        const cached = readCache<{ space_id: string }>(userId, cacheKey);

        if (cached?.data.space_id && shouldRemove(cached.data.space_id)) {
          removeCache(userId, cacheKey);
          removed = true;
        }
      }
    }
  } catch {
    console.warn("Could not prune space resources");
  }

  const spaces = readCache<{ id: string }[]>(userId, cacheKeys.spaces);

  if (Array.isArray(spaces?.data)) {
    const updated = spaces.data.filter((space) => !shouldRemove(space.id));

    if (updated.length !== spaces.data.length) {
      writeCache(userId, cacheKeys.spaces, updated);
      removed = true;
    }
  }

  for (const key of [cacheKeys.recentResources, cacheKeys.pinnedResources]) {
    const cached = readCache<{ space_id: string }[]>(userId, key);

    if (Array.isArray(cached?.data)) {
      const updated = cached.data.filter((resource) => !shouldRemove(resource.space_id));

      if (updated.length !== cached.data.length) {
        writeCache(userId, key, updated);
        removed = true;
      }
    }
  }

  return removed;
}

export function invalidateSpaceCache(userId: string, spaceId: string) {
  pruneSpaceCache(userId, (id) => id === spaceId);
  advanceCacheRevision(userId);
}

export function reconcileSpaceCache(userId: string, spaces: { id: string }[]) {
  if (!spaces.every((space) => typeof space?.id === "string" && space.id.length > 0)) throw new Error("Invalid spaces response");

  const accessibleIds = new Set(spaces.map((space) => space.id));

  const removed = pruneSpaceCache(userId, (id) => !accessibleIds.has(id));

  if (removed) {
    writeCache(userId, cacheKeys.spaces, spaces);
    advanceCacheRevision(userId);
  }
}
