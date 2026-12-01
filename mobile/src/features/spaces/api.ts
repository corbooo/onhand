import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import { getSpaceLists } from "@/features/lists/api";

export type Space = {
  id: string;
  name: string;
  is_personal: boolean;
};

export type ResourceType = "list" | "inventory";

type ResourceSummary = {
  id: string;
  space_id: string;
  name: string;
};

export type SpaceResource = ResourceSummary & { type: ResourceType };

export type RecentResource = SpaceResource & {
  updated_at: string;
};

export function getRecentResources(): Promise<RecentResource[]> {
  return apiGet<RecentResource[]>("/spaces/recent-resources");
}

const resourcePaths = {
  list: "lists",
  inventory: "inventories",
} as const;

export function getSpaces(): Promise<Space[]> {
  return apiGet<Space[]>("/spaces");
}

export async function getSpaceResources(spaceId: string): Promise<SpaceResource[]> {
  const [lists, inventories] = await Promise.all([
    getSpaceLists(spaceId),
    apiGet<ResourceSummary[]>(`/spaces/${spaceId}/inventories`),
  ]);

  return [
    ...lists.map((list): SpaceResource => ({ ...list, type: "list" })),
    ...inventories.map((inventory): SpaceResource => ({ ...inventory, type: "inventory" })),
  ];
}

export async function createSpaceResource(
  spaceId: string,
  type: ResourceType,
  name: string,
): Promise<SpaceResource> {
  const resource = await apiPost<ResourceSummary>(`/spaces/${spaceId}/${resourcePaths[type]}`, {
    name,
  });

  return { ...resource, type };
}

export function renameSpaceResource(
  resource: SpaceResource,
  name: string,
): Promise<ResourceSummary> {
  return apiPatch<ResourceSummary>(`/${resourcePaths[resource.type]}/${resource.id}`, { name });
}

export function deleteSpaceResource(resource: SpaceResource): Promise<void> {
  return apiDelete<void>(`/${resourcePaths[resource.type]}/${resource.id}`);
}
