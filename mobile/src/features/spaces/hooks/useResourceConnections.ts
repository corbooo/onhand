import { useCallback, useRef, useState } from "react";

import { getSpaceResources } from "@/features/spaces/api";
import { useCachedCollection } from "@/hooks/useCachedCollection";
import { cacheKeys } from "@/lib/cache";
import { getErrorMessage } from "@/lib/errors";

import type { MenuAction } from "@/context/MenuContext";
import type { ResourceSummary, ResourceType } from "@/types/resources";

type Mode = "link" | "unlink" | "match";

export function useResourceConnections(
  resource: ResourceSummary | null,
  targetType: ResourceType,
  linked: ResourceSummary[],
  busy: boolean,
  persistLink: (targetId: string, linked: boolean) => Promise<void>,
) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [target, setTarget] = useState<ResourceSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const spaceId = resource?.space_id;

  const load = useCallback(() => (spaceId ? getSpaceResources(spaceId) : Promise.resolve([])), [spaceId]);
  const resources = useCachedCollection(spaceId && mode === "link" ? cacheKeys.spaceResources(spaceId) : null, load);
  const loadError = mode === "link" ? (resources.error ?? resources.refreshError) : null;
  const loading = mode === "link" && (resources.loading || resources.refreshing);
  const choices =
    mode === "link"
      ? loadError
        ? []
        : resources.data.filter((item) => item.type === targetType && !linked.some((existing) => existing.id === item.id))
      : linked;

  function close() {
    if (submitting.current) return;
    setMode(null);
    setTarget(null);
    setError(null);
  }

  function open(next: Mode) {
    if (!resource || busy || submitting.current) return;
    setMode(next);
    setTarget(next !== "link" && linked.length === 1 ? linked[0] : null);
    setError(null);
  }

  async function update(item: ResourceSummary, connect: boolean) {
    if (!resource || busy || submitting.current) return;

    submitting.current = true;
    setError(null);
    try {
      await persistLink(item.id, connect);
      // Offer matching immediately after a successful link.
      setMode(connect ? "match" : null);
      setTarget(connect ? item : null);
    } catch (error) {
      setError(getErrorMessage(error, connect ? "Could not link resource" : "Could not unlink resource"));
    } finally {
      submitting.current = false;
    }
  }

  function select(id: string) {
    if (busy || loading || loadError || submitting.current) return;
    const item = choices.find((item) => item.id === id);
    if (!item) return;

    if (mode === "link") {
      void update(item, true);
    } else {
      setTarget(item);
      setError(null);
    }
  }

  const label = targetType === "list" ? "List" : "Inventory";
  const actions: MenuAction[] = [
    { id: "link-resource", label: `Link ${label}`, enabled: !busy, onPress: () => open("link") },
    ...(linked.length
      ? [
          { id: "match-items", label: "Match Items", enabled: !busy, onPress: () => open("match") },
          { id: "unlink-resource", label: `Unlink ${label}`, enabled: !busy, onPress: () => open("unlink") },
        ]
      : []),
  ];

  function unlink() {
    if (target) void update(target, false);
  }

  return { mode, target, label, actions, choices, loading, error: error ?? loadError, close, select, unlink };
}
