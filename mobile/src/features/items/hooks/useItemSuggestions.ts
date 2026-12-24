import { useEffect, useState } from "react";

import { getItemSuggestions } from "@/features/items/api";
import type { ItemSuggestion, ItemSuggestionScope } from "@/features/items/types";

export function useItemSuggestions(scope: ItemSuggestionScope | undefined, name: string, enabled: boolean) {
  const [suggestions, setSuggestions] = useState<ItemSuggestion[]>([]);

  const resourceType = scope?.resourceType;
  const resourceId = scope?.resourceId;
  const query = name.trim();

  useEffect(() => {
    setSuggestions([]);

    if (!enabled || !resourceType || !resourceId || query.length < 2) return;

    let active = true;

    const timer = setTimeout(async () => {
      try {
        const results = await getItemSuggestions({ resourceType, resourceId }, query);

        if (active) setSuggestions(results);
      } catch {
        if (active) setSuggestions([]);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enabled, resourceType, resourceId, query]);

  return suggestions;
}
