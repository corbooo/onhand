import EditIcon from "@/assets/icons/edit.svg";
import TrashIcon from "@/assets/icons/trash.svg";

import type { DropdownAction } from "@/components/ui/DropdownMenu";
import { colors } from "@/theme/colors";

export function editAction(onPress: () => void, label = "Edit"): DropdownAction {
  return {
    label,
    icon: <EditIcon width={20} height={20} color={colors.muted} />,
    onPress,
  };
}

export function deleteAction(onPress: () => void, label = "Delete"): DropdownAction {
  return {
    label,
    icon: <TrashIcon width={20} height={20} color={colors.danger} />,
    onPress,
    destructive: true,
  };
}
