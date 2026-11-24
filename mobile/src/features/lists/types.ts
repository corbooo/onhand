export type ListItem = {
  id: string;
  name: string;
  quantity: string;
  checked: boolean;
};

export type ListDetail = {
  id: string;
  space_id: string;
  space_name: string;
  name: string;
  items: ListItem[];
};

export type ListItemInput = {
  name: string;
  quantity: string;
};

export type ListItemChanges = Partial<
  ListItemInput & {
    checked: boolean;
  }
>;
