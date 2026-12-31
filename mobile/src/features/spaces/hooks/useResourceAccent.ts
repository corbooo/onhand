import { ACCENTS, usePreferences } from "@/context/PreferencesContext";
import { useTheme } from "@/theme/styles";
import type { ResourceType } from "@/types/resources";

export function useResourceAccent(type: ResourceType, id: string) {
  const { colors } = useTheme();
  const { mode, accents } = usePreferences();
  const accent = ACCENTS.find((option) => option.value === accents[type + ":" + id]);
  if (accent) {
    const color = accent[mode];
    return { color, backgroundColor: mode === "light" ? accent.lightSurface : color + "16", borderColor: color + "59" };
  }
  return type === "list"
    ? { color: colors.primary, backgroundColor: colors.listSurface, borderColor: colors.listBorder }
    : { color: colors.inventory, backgroundColor: colors.inventorySurface, borderColor: colors.inventoryBorder };
}
