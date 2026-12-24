import { apiGet } from "@/lib/api";
import type { ItemSuggestion, ItemSuggestionScope } from "@/features/items/types";

export function getItemSuggestions(scope: ItemSuggestionScope, query: string): Promise<ItemSuggestion[]> {
  const params = new URLSearchParams({
    resource_type: scope.resourceType,
    resource_id: scope.resourceId,
    q: query,
  });

  return apiGet<ItemSuggestion[]>(`/items/suggestions?${params}`);
}
