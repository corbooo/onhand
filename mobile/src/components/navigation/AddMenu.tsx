import { Pressable, StyleSheet, Text, View } from "react-native";

import AddIcon from "@/assets/icons/add.svg";
import FolderIcon from "@/assets/icons/folder.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import InviteIcon from "@/assets/icons/invite.svg";
import JoinIcon from "@/assets/icons/join_space.svg";
import LinkIcon from "@/assets/icons/link.svg";
import ListIcon from "@/assets/icons/list.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";
import UnlinkIcon from "@/assets/icons/unlink.svg";

import type { MenuAction } from "@/context/MenuContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type AddMenuProps = {
  actions: MenuAction[];
  onSelect: (action: MenuAction) => void;
};

const optionDetails: Record<string, { Icon: typeof AddIcon; color: string }> = {
  "add-item": { Icon: AddIcon, color: colors.primary },
  "create-list": { Icon: ListIcon, color: colors.primary },
  "create-inventory": { Icon: InventoryIcon, color: colors.inventory },
  "create-folder": { Icon: FolderIcon, color: colors.folder },
  "create-space": { Icon: SpacesIcon, color: colors.secondary },
  "link-list": { Icon: LinkIcon, color: colors.secondary },
  "unlink-list": { Icon: UnlinkIcon, color: colors.secondary },
  "join-space": { Icon: JoinIcon, color: colors.secondary },
  "invite-member": { Icon: InviteIcon, color: colors.secondary },
};

export default function AddMenu({ actions, onSelect }: AddMenuProps) {
  return (
    <View style={styles.panel}>
      {actions.map((action) => {
        const { id, label } = action;
        const enabled = action.enabled !== false && !!action.onPress;

        const { Icon, color } = optionDetails[id] ?? { Icon: AddIcon, color: colors.muted };

        return (
          <Pressable
            key={id}
            style={[styles.option, !enabled && sharedStyles.disabled]}
            disabled={!enabled}
            onPress={() => onSelect(action)}
          >
            <Icon width={26} height={26} color={color} />
            <Text style={sharedStyles.itemTitle}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    ...sharedStyles.outlinedCard,
    width: 280,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  option: {
    ...sharedStyles.outline,
    ...sharedStyles.row,
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
});
