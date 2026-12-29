import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

import "expo-sqlite/localStorage/install";

export const RESOURCE_LAYOUTS = [
  { value: "stacked", label: "Stacked" },
  { value: "lists-left", label: "Split — lists left" },
  { value: "inventories-left", label: "Split — inventories left" },
] as const;

export const ITEM_DENSITIES = [
  { value: "compact", label: "Compact" },
  { value: "standard", label: "Standard" },
  { value: "comfortable", label: "Comfortable" },
] as const;

export type ResourceLayout = (typeof RESOURCE_LAYOUTS)[number]["value"];

export type ItemDensity = (typeof ITEM_DENSITIES)[number]["value"];

type Preferences = {
  resourceLayout: ResourceLayout;
  itemDensity: ItemDensity;
  setResourceLayout: (value: ResourceLayout) => void;
  setItemDensity: (value: ItemDensity) => void;
};

const PreferencesContext = createContext<Preferences | null>(null);

const LAYOUT_KEY = "onhand:preferences:resource-layout";
const DENSITY_KEY = "onhand:preferences:item-density";

function readPreference<T extends string>(key: string, options: readonly { value: T }[], fallback: T): T {
  try {
    const stored = localStorage.getItem(key);

    return options.find((option) => option.value === stored)?.value ?? fallback;
  } catch {
    return fallback;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    console.warn("Could not save preference");
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [resourceLayout, setLayout] = useState<ResourceLayout>(() => readPreference(LAYOUT_KEY, RESOURCE_LAYOUTS, "stacked"));

  const [itemDensity, setDensity] = useState<ItemDensity>(() => readPreference(DENSITY_KEY, ITEM_DENSITIES, "compact"));

  function setResourceLayout(value: ResourceLayout) {
    setLayout(value);
    savePreference(LAYOUT_KEY, value);
  }

  function setItemDensity(value: ItemDensity) {
    setDensity(value);
    savePreference(DENSITY_KEY, value);
  }

  return (
    <PreferencesContext.Provider value={{ resourceLayout, itemDensity, setResourceLayout, setItemDensity }}>{children}</PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }

  return context;
}
