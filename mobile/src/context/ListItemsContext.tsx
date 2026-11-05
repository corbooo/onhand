import { createContext, useContext, useState, type ReactNode } from "react";
import { initialItemsByList, type ListItem } from "@/data/sample";

type ItemsByList = Record<string, ListItem[]>;

type ListItemsContextValue = {
  itemsByList: ItemsByList;
  updateItems: (
    listId: string,
    update: (items: ListItem[]) => ListItem[]
  ) => void;
};

const ListItemsContext = createContext<ListItemsContextValue | null>(null);

export function ListItemsProvider({ children }: { children: ReactNode }) {
  const [itemsByList, setItemsByList] = useState(initialItemsByList);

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
    <ListItemsContext.Provider value={{ itemsByList, updateItems }}>
      {children}
    </ListItemsContext.Provider>
  );
}

export function useListItems() {
  const context = useContext(ListItemsContext);

  if (!context) {
    throw new Error("useListItems must be used within ListItemsProvider");
  }

  return context;
}