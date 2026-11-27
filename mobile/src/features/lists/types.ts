export type ListItem = {
  id: string;
  name: string;
  quantity: string;
  checked: boolean;
  saved_for_later: boolean;
};

export type ListSummary = {
  id: string;
  space_id: string;
  name: string;
};

export type ListDetail = ListSummary & {
  space_name: string;
  items: ListItem[];
};

export type ListItemInput = {
  name: string;
  quantity: string;
};

export type ListItemChanges = Partial<
  ListItemInput & {
    checked: boolean;
    saved_for_later: boolean;
  }
>;

export type ListItemSection = "checked" | "saved_for_later";
