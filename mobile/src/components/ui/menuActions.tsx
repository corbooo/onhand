import { EditIcon, PinIcon, TrashIcon, UnpinIcon } from "@/icons";

import type { DropdownAction } from "@/components/ui/DropdownMenu";
import { useTheme } from "@/theme/styles";

function ActionIcon({ Icon, destructive = false }: { Icon: typeof EditIcon; destructive?: boolean }) {
  const { colors } = useTheme();
  return <Icon width={20} height={20} color={destructive ? colors.danger : colors.muted} />;
}

export function editAction(onPress: () => void, label = "Edit"): DropdownAction {
  return { label, icon: <ActionIcon Icon={EditIcon} />, onPress };
}

export function deleteAction(onPress: () => void, label = "Delete"): DropdownAction {
  return { label, icon: <ActionIcon Icon={TrashIcon} destructive />, onPress, destructive: true };
}

export function pinAction(onPress: () => void, pinned: boolean, disabled: boolean): DropdownAction {
  const Icon = pinned ? UnpinIcon : PinIcon;
  return { label: pinned ? "Unpin" : "Pin", icon: <ActionIcon Icon={Icon} />, onPress, disabled };
}
