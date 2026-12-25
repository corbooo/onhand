import DropdownMenu from "@/components/ui/DropdownMenu";

import { usePinnedResources } from "@/features/spaces/hooks/usePinnedResources";
import type { SpaceResource } from "@/types/resources";

type ResourcePinMenuProps = { resource: SpaceResource; pins: ReturnType<typeof usePinnedResources>; disabled?: boolean };

export default function ResourcePinMenu({ resource, pins, disabled }: ResourcePinMenuProps) {
  return (
    <DropdownMenu
      disabled={disabled || pins.busy}
      actions={[{ label: pins.isPinned(resource) ? "Unpin" : "Pin", onPress: () => void pins.togglePin(resource) }]}
    />
  );
}
