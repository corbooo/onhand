import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

import "expo-sqlite/localStorage/install";

export const RESOURCE_LAYOUTS = [
  { value: "stacked", label: "Stacked" },
  { value: "lists-left", label: "Lists left" },
  { value: "inventories-left", label: "Inventories left" },
] as const;

export const ITEM_DENSITIES = [
  { value: "compact", label: "Compact" },
  { value: "standard", label: "Standard" },
  { value: "spaced", label: "Spaced" },
] as const;

export type ResourceLayout = (typeof RESOURCE_LAYOUTS)[number]["value"];

export type ItemDensity = (typeof ITEM_DENSITIES)[number]["value"];

export const MODES = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
] as const;

export const TEXT_SIZES = [
  { value: "regular", label: "Regular", size: 16 },
  { value: "medium", label: "Medium", size: 18 },
  { value: "large", label: "Large", size: 21 },
] as const;

export const HOLD_TIMES = [
  { value: "quick", label: "Quick", delay: 280 },
  { value: "normal", label: "Standard", delay: 360 },
  { value: "long", label: "Long", delay: 550 },
] as const;

export const ACCENTS = [
  { value: "orange", label: "Orange", dark: "#ff9e57", light: "#7d3100", lightSurface: "#f6bb87" },
  { value: "teal", label: "Teal", dark: "#62e5d5", light: "#004e48", lightSurface: "#99dccf" },
  { value: "blue", label: "Blue", dark: "#95c7ff", light: "#194679", lightSurface: "#a9cff9" },
  { value: "violet", label: "Violet", dark: "#d2b2ff", light: "#54308c", lightSurface: "#cdbcf6" },
  { value: "rose", label: "Rose", dark: "#ffa6c3", light: "#842044", lightSurface: "#f4b5cb" },
  { value: "green", label: "Green", dark: "#a0eaa8", light: "#1c552f", lightSurface: "#a8dfa9" },
] as const;

export type Accent = (typeof ACCENTS)[number]["value"];
const options = { resourceLayout: RESOURCE_LAYOUTS, itemDensity: ITEM_DENSITIES, mode: MODES, textSize: TEXT_SIZES, holdTime: HOLD_TIMES };

type Display = { [K in keyof typeof options]: (typeof options)[K][number]["value"] };
const defaults: Display = { resourceLayout: "stacked", itemDensity: "compact", mode: "dark", textSize: "medium", holdTime: "normal" };
const keys = {
  resourceLayout: "resource-layout",
  itemDensity: "item-density",
  mode: "mode",
  textSize: "text-size",
  holdTime: "hold-time",
  accents: "accents",
};

type Preferences = Display & {
  itemSize: number;
  holdDelay: number;
  update: <K extends keyof Display>(key: K, value: Display[K]) => void;
  accents: Record<string, Accent>;
  setAccent: (key: string, value?: Accent) => void;
  reset: () => void;
};

const PreferencesContext = createContext<Preferences | null>(null);

function read(key: keyof typeof keys) {
  try {
    return localStorage.getItem("onhand:preferences:" + keys[key]);
  } catch {
    return null;
  }
}

function save(key: keyof typeof keys, value: string) {
  try {
    localStorage.setItem("onhand:preferences:" + keys[key], value);
  } catch {
    console.warn("Could not save preference");
  }
}

function readDisplay() {
  const initial = { ...defaults };

  function load<K extends keyof Display>(key: K) {
    const value = read(key);
    if (options[key].some((option) => option.value === value)) initial[key] = value as Display[K];
  }
  (Object.keys(defaults) as (keyof Display)[]).forEach(load);
  return initial;
}

function readAccents() {
  const valid: Record<string, Accent> = {};
  try {
    const stored = JSON.parse(read("accents") ?? "{}");
    for (const [key, value] of Object.entries(stored)) {
      const accent = ACCENTS.find((option) => option.value === value);
      if (accent && key.includes(":")) valid[key] = accent.value;
    }
  } catch {
    return {};
  }
  return valid;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [display, setDisplay] = useState(readDisplay);
  const [accents, setAccents] = useState<Record<string, Accent>>(readAccents);

  function update<K extends keyof Display>(key: K, value: Display[K]) {
    setDisplay((current) => ({ ...current, [key]: value }));
    save(key, value);
  }

  function setAccent(key: string, value?: Accent) {
    const next = { ...accents };
    if (value) next[key] = value;
    else delete next[key];
    setAccents(next);
    save("accents", JSON.stringify(next));
  }

  function reset() {
    setDisplay(defaults);
    setAccents({});
    for (const key of Object.keys(defaults) as (keyof Display)[]) save(key, defaults[key]);
    save("accents", "{}");
  }
  const itemSize = TEXT_SIZES.find((option) => option.value === display.textSize)!.size;
  const holdDelay = HOLD_TIMES.find((option) => option.value === display.holdTime)!.delay;
  return (
    <PreferencesContext.Provider value={{ ...display, itemSize, holdDelay, update, accents, setAccent, reset }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }

  return context;
}
