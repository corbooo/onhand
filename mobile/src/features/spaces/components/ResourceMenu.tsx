import { useState } from "react";
import { View } from "react-native";
import DropdownMenu, { type DropdownAction } from "@/components/ui/DropdownMenu";
import { pinAction } from "@/components/ui/menuActions";
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import { ACCENTS, usePreferences } from "@/context/PreferencesContext";
import type { ResourceType, SpaceResource } from "@/types/resources";
import { useTheme } from "@/theme/styles";
import ResourceColorDialog from "./ResourceColorDialog";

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

export default function ResourceMenu({
  resource,
  actions = [],
  compact = false,
}: {
  resource: SpaceResource;
  compact?: boolean;
  actions?: DropdownAction[];
}) {
  const [open, setOpen] = useState(false);
  const pins = usePinnedResources();
  const { accents, setAccent } = usePreferences();
  const { colors } = useTheme();
  const key = resource.type + ":" + resource.id;
  const { color } = useResourceAccent(resource.type, resource.id);
  return (
    <>
      <DropdownMenu
        compact={compact}
        actions={[
          pinAction(() => void pins.togglePin(resource), pins.isPinned(resource), pins.busy),
          {
            label: "Change color",
            icon: <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: color }} />,
            onPress: () => setOpen(true),
          },
          ...actions,
        ]}
      />
      {open && (
        <ResourceColorDialog
          defaultColor={resource.type === "list" ? colors.primary : colors.inventory}
          selectedAccent={accents[key]}
          onSelect={(accent) => {
            setAccent(key, accent);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
