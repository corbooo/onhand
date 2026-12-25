import { EditIcon, PinIcon, TrashIcon, UnpinIcon } from "@/icons";

import type { DropdownAction } from "@/components/ui/DropdownMenu";
import { colors } from "@/theme/colors";

export function editAction(onPress: () => void, label = "Edit"): DropdownAction {
  return { label, icon: <EditIcon width={20} height={20} color={colors.muted} />, onPress };
}

export function deleteAction(onPress: () => void, label = "Delete"): DropdownAction {
  return { label, icon: <TrashIcon width={20} height={20} color={colors.danger} />, onPress, destructive: true };
}

export function pinAction(onPress: () => void, pinned: boolean, disabled: boolean): DropdownAction {
  const Icon = pinned ? UnpinIcon : PinIcon;
  return { label: pinned ? "Unpin" : "Pin", icon: <Icon width={20} height={20} color={colors.muted} />, onPress, disabled };
}
