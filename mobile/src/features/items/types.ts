import type { ResourceType } from "@/types/resources";

export type ItemInput = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
};

export type ItemDraft = {
  name: string;
  quantity: string;
  unit: string;
  notes: string;
  catalogId?: string;
};

export type Item = ItemInput & {
  id: string;
};

export type ItemMatch = {
  list_item_id: string;
  inventory_item_id: string;
  list_name: string;
  inventory_name: string;
};

export type ItemSuggestion = {
  catalog_id: string;
  name: string;
};

export type ItemSuggestionScope = {
  resourceType: ResourceType;
  resourceId: string;
};
