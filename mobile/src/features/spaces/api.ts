import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";

import type { ResourceType, ResourceSummary, SpaceResource, RecentResource } from "@/types/resources";

export type { ResourceType, SpaceResource, RecentResource } from "@/types/resources";

export type Space = { id: string; name: string; is_personal: boolean; is_owner: boolean };

export type SpaceMember = { user_id: string; display_name: string; is_owner: boolean };

export type SpaceInvitationSummary = { id: string; created_at: string; expires_at: string };

export type SpaceInvitation = SpaceInvitationSummary & { code: string };

export function getRecentResources(): Promise<RecentResource[]> {
  return apiGet<RecentResource[]>("/spaces/recent-resources");
}

export function getSpaces(): Promise<Space[]> {
  return apiGet<Space[]>("/spaces");
}

export function createSpace(name: string): Promise<Space> {
  return apiPost<Space>("/spaces", { name });
}

export function renameSpace(spaceId: string, name: string): Promise<Space> {
  return apiPatch<Space>(`/spaces/${spaceId}`, { name });
}

export function deleteSpace(spaceId: string): Promise<void> {
  return apiDelete<void>(`/spaces/${spaceId}`);
}

export function joinSpace(code: string): Promise<Space> {
  return apiPost<Space>("/spaces/join", { code });
}

export function createSpaceInvitation(spaceId: string): Promise<SpaceInvitation> {
  return apiPost<SpaceInvitation>(`/spaces/${spaceId}/invitations`, {});
}

export function getSpaceInvitations(spaceId: string): Promise<SpaceInvitationSummary[]> {
  return apiGet<SpaceInvitationSummary[]>(`/spaces/${spaceId}/invitations`);
}

export function revokeSpaceInvitation(spaceId: string, invitationId: string): Promise<void> {
  return apiDelete<void>(`/spaces/${spaceId}/invitations/${invitationId}`);
}

export function getSpaceMembers(spaceId: string): Promise<SpaceMember[]> {
  return apiGet<SpaceMember[]>(`/spaces/${spaceId}/members`);
}

export function removeSpaceMember(spaceId: string, memberId: string): Promise<void> {
  return apiDelete<void>(`/spaces/${spaceId}/members/${memberId}`);
}

export function getSpaceResources(spaceId: string): Promise<SpaceResource[]> {
  return apiGet<SpaceResource[]>(`/spaces/${spaceId}/resources`);
}

export function reorderSpaceResources(spaceId: string, resources: SpaceResource[]): Promise<void> {
  return apiPatch<void>(`/spaces/${spaceId}/resources/reorder`, { resources: resources.map(({ id, type }) => ({ id, type })) });
}

const resourcePaths = { list: "lists", inventory: "inventories" } as const;

export async function createSpaceResource(spaceId: string, type: ResourceType, name: string): Promise<SpaceResource> {
  const resource = await apiPost<ResourceSummary>(`/spaces/${spaceId}/${resourcePaths[type]}`, { name });

  return { ...resource, type };
}

export function renameSpaceResource(resource: SpaceResource, name: string): Promise<ResourceSummary> {
  return apiPatch<ResourceSummary>(`/${resourcePaths[resource.type]}/${resource.id}`, { name });
}

export function deleteSpaceResource(resource: SpaceResource): Promise<void> {
  return apiDelete<void>(`/${resourcePaths[resource.type]}/${resource.id}`);
}

export function getPinnedResources(): Promise<SpaceResource[]> {
  return apiGet<SpaceResource[]>("/pins");
}

export function setResourcePinned(resource: SpaceResource, pinned: boolean): Promise<SpaceResource[]> {
  const path = `/pins/${resource.type}/${resource.id}`;

  return pinned ? apiPost<SpaceResource[]>(path, {}) : apiDelete<SpaceResource[]>(path);
}
