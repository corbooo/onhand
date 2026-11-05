export type ShoppingList = {
    id: string;
    spaceId: string;
    name: string;
};

export const shoppingLists: ShoppingList[] = [
    {
        id: "groceries",
        spaceId: "personal",
        name: "Groceries",
    },
    {
        id: "weekend",
        spaceId: "personal",
        name: "Weekend Shopping",
    },
];

export type ListItem = {
    id: number;
    name: string;
    quantity: string;
    purchased: boolean;
}

export const initialItemsByList: Record<string, ListItem[]> = {
  groceries: [
    { id: 1, name: "Oats", quantity: "1 container", purchased: false },
    { id: 2, name: "Milk", quantity: "2 jugs", purchased: false },
  ],
  weekend: [
    { id: 1, name: "Car Wash", quantity: "1", purchased: false },
    { id: 2, name: "New Notebook", quantity: "2", purchased: false },
  ],
};