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
};

export type Item = ItemInput & {
  id: string;
};
