import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { InfoIcon, MoreIcon, SortIcon } from "@/icons";

import Dialog from "@/components/dialogs/Dialog";

import { CheckmarkIcon, DragIcon, FolderIcon, ForwardIcon, RestoreIcon, SelectAllIcon } from "@/icons";

import { useTheme } from "@/theme/styles";
import { radius } from "@/theme/tokens";

type ResourceHelpProps = { resourceType: "list" | "inventory" | "space" };

export default function ResourceHelp({ resourceType }: ResourceHelpProps) {
  const { colors, sharedStyles } = useTheme();
  const [open, setOpen] = useState(false);

  const isInventory = resourceType === "inventory";

  const isSpace = resourceType === "space";

  const spaceActions = [
    {
      Icon: ForwardIcon,
      color: colors.secondary,
      background: colors.spaceSurface,
      title: "Open resources",
      description: "Tap a list or inventory to open it.",
    },
    {
      Icon: MoreIcon,
      color: colors.secondary,
      background: colors.spaceSurface,
      title: "Resource options",
      description: "Pin, rename, customize or delete a resource.",
    },
    {
      Icon: SortIcon,
      color: colors.primary,
      background: colors.listSurface,
      title: "Sort resources",
      description: "Choose custom or alphabetical ordering.",
    },
    {
      Icon: DragIcon,
      color: colors.muted,
      background: colors.background,
      title: "Reorder resources",
      description: "Hold and drag the handle in Custom order. Your arrangement is personal.",
    },
  ];

  const actions = isSpace
    ? spaceActions
    : [
        {
          Icon: ForwardIcon,
          color: isInventory ? colors.inventory : colors.primary,
          background: isInventory ? colors.inventorySurface : colors.listSurface,
          title: "View details",
          description: "Tap an item to view its details and actions.",
        },
        ...(isInventory
          ? [
              {
                Icon: SelectAllIcon,
                color: colors.secondary,
                background: colors.spaceSurface,
                title: "Select items",
                description: "Hold an item to start selection, then tap others.",
              },
              {
                Icon: FolderIcon,
                color: colors.folder,
                background: colors.folderSurface,
                title: "Open folders",
                description: "Tap a folder to view its contents.",
              },
            ]
          : [
              {
                Icon: CheckmarkIcon,
                color: colors.secondary,
                background: colors.spaceSurface,
                title: "Mark as purchased",
                description: "Tap the circle beside an item.",
              },
              {
                Icon: RestoreIcon,
                color: colors.folder,
                background: colors.folderSurface,
                title: "Restore items",
                description: "Return checked or saved items to the active list.",
              },
            ]),
        {
          Icon: DragIcon,
          color: colors.muted,
          background: colors.background,
          title: "Reorder",
          description: "Hold and drag the six-dot handle when available.",
        },
      ];

  return (
    <>
      <Text style={sharedStyles.caption}>Info</Text>
      <Pressable onPress={() => setOpen(true)}>
        <InfoIcon width={30} height={30} color={colors.muted} />
      </Pressable>

      {open && (
        <Dialog
          visible
          title={isSpace ? "Resource actions" : isInventory ? "Inventory actions" : "List actions"}
          confirmLabel="Got it"
          onClose={() => setOpen(false)}
        >
          {actions.map(({ Icon, color, background, title, description }) => (
            <View key={title} style={sharedStyles.rowMedium}>
              <View style={[sharedStyles.center, { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: background }]}>
                <Icon width={24} height={24} color={color} />
              </View>

              <View style={sharedStyles.itemDetails}>
                <Text style={sharedStyles.itemTitle}>{title}</Text>

                <Text style={sharedStyles.caption}>{description}</Text>
              </View>
            </View>
          ))}
        </Dialog>
      )}
    </>
  );
}
