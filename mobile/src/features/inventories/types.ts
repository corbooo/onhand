export type InventoryItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  low_stock_threshold: number | null;
};

export type InventoryDetail = {
  id: string;
  space_id: string;
  space_name: string;
  name: string;
  linked_list_id: string | null;
  items: InventoryItem[];
};

export type InventoryItemInput = {
  name: string;
  quantity: number | null;
  unit: string | null;
  low_stock_threshold: number | null;
};

export type InventoryItemChanges = Partial<InventoryItemInput>;

export type LinkableList = {
  id: string;
  space_id: string;
  name: string;
};

export type InventoryLinkResult = {
  linked_list_id: string | null;
};
