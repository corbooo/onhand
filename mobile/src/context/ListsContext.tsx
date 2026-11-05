import { createContext, useContext, useState, type ReactNode } from "react";
import { shoppingLists, initialItemsByList, type ShoppingList, type ListItem } from "@/data/sample";

type ItemsByList = Record<string, ListItem[]>;

type ListsContextValue = {
  lists: ShoppingList[];
  itemsByList: ItemsByList;
  createList: (spaceId: string, name: string) => string | null; 
  updateItems: (
    listId: string,
    update: (items: ListItem[]) => ListItem[]
  ) => void;
};

const ListsContext = createContext<ListsContextValue | null>(null);

export function ListsProvider({ children }: { children: ReactNode }) {
  const [lists, setLists] = useState<ShoppingList[]>(shoppingLists);
  const [itemsByList, setItemsByList] = useState(initialItemsByList);

  function createList(spaceId: string, name: string): string | null {
    const trimmedName = name.trim();

    if (!trimmedName) return null;

    const id = `list-${Date.now()}`;

    setLists((current) => [
      ...current,
      { id, spaceId, name: trimmedName },
    ]);

    return id;
  }

  function updateItems(
    listId: string,
    update: (items: ListItem[]) => ListItem[]
  ) {
    setItemsByList((current) => ({
      ...current,
      [listId]: update(current[listId] ?? []),
    }));
  }

  return (
    <ListsContext.Provider value={{ lists, itemsByList,createList, updateItems }}>
      {children}
    </ListsContext.Provider>
  );
}

export function useLists() {
  const context = useContext(ListsContext);

  if (!context) {
    throw new Error("useLists must be used within ListsProvider");
  }

  return context;
}