export type ResourceType = "list" | "inventory";

export type ResourceSummary = {
  id: string;
  space_id: string;
  name: string;
};

export type ResourceDetail = ResourceSummary & {
  space_name: string;
};

export type SpaceResource = ResourceSummary & {
  type: ResourceType;
};

export type RecentResource = SpaceResource & {
  updated_at: string;
};
