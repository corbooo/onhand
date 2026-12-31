import { useState } from "react";
import { View } from "react-native";

import DropdownMenu, { type DropdownAction } from "@/components/ui/DropdownMenu";
import { pinAction } from "@/components/ui/menuActions";
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useTheme } from "@/theme/styles";
import type { SpaceResource } from "@/types/resources";

import { useResourceAccent } from "../hooks/useResourceAccent";
import ResourceColorDialog from "./ResourceColorDialog";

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
