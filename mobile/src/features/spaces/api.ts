import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import type { ResourceType, ResourceSummary, SpaceResource, RecentResource } from "@/types/resources";

export type { ResourceType, SpaceResource, RecentResource } from "@/types/resources";

export type Space = {
  id: string;
  name: string;
  is_personal: boolean;
};

export function getRecentResources(): Promise<RecentResource[]> {
  return apiGet<RecentResource[]>("/spaces/recent-resources");
}

export function getSpaces(): Promise<Space[]> {
  return apiGet<Space[]>("/spaces");
}

export function createSpace(name: string): Promise<Space> {
  return apiPost<Space>("/spaces", { name });
}

export function getSpaceResources(spaceId: string): Promise<SpaceResource[]> {
  return apiGet<SpaceResource[]>(`/spaces/${spaceId}/resources`);
}

const resourcePaths = {
  list: "lists",
  inventory: "inventories",
} as const;

export async function createSpaceResource(spaceId: string, type: ResourceType, name: string): Promise<SpaceResource> {
  const resource = await apiPost<ResourceSummary>(`/spaces/${spaceId}/${resourcePaths[type]}`, {
    name,
  });

  return { ...resource, type };
}

export function renameSpaceResource(resource: SpaceResource, name: string): Promise<ResourceSummary> {
  return apiPatch<ResourceSummary>(`/${resourcePaths[resource.type]}/${resource.id}`, { name });
}

export function deleteSpaceResource(resource: SpaceResource): Promise<void> {
  return apiDelete<void>(`/${resourcePaths[resource.type]}/${resource.id}`);
}
