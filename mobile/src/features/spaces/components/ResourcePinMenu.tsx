import DropdownMenu from "@/components/ui/DropdownMenu";
import { pinAction } from "@/components/ui/menuActions";
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import type { SpaceResource } from "@/types/resources";

type ResourcePinMenuProps = { resource: SpaceResource };

export default function ResourcePinMenu({ resource }: ResourcePinMenuProps) {
  const pins = usePinnedResources();
  return <DropdownMenu actions={[pinAction(() => void pins.togglePin(resource), pins.isPinned(resource), pins.busy)]} />;
}
