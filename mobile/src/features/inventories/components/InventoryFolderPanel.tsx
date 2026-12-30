import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ScrollView } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import type { AnimatedRef } from "react-native-reanimated";

import { AddIcon, CloseIcon, OpenFolderIcon, SelectAllIcon } from "@/icons";

import DropdownMenu from "@/components/ui/DropdownMenu";
import { deleteAction, editAction } from "@/components/ui/menuActions";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { navigation, radius, spacing } from "@/theme/tokens";

type InventoryFolderPanelProps = {
  name: string;
  itemCount: number;
  children: ReactNode;
  scrollRef: AnimatedRef<ScrollView>;
  busy?: boolean;
  navigationDisabled?: boolean;
  selecting?: boolean;
  onSelectItems: () => void;
  onAdd: () => void;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
};

export default function InventoryFolderPanel({
  name,
  itemCount,
  children,
  scrollRef,
  busy = false,
  navigationDisabled = busy,
  selecting = false,
  onSelectItems,
  onAdd,
  onRename,
  onDelete,
  onClose,
}: InventoryFolderPanelProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <Animated.View entering={FadeIn.duration(150)} style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} disabled={navigationDisabled} />

      <Animated.View entering={FadeInDown.duration(200)} style={styles.panel}>
        <View style={styles.header}>
          <OpenFolderIcon width={28} height={28} color={colors.folder} />

          <View style={sharedStyles.itemDetails}>
            <Text style={sharedStyles.sectionTitle} numberOfLines={2}>
              {name}
            </Text>
            <Text style={[sharedStyles.caption, styles.caption]}>
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </Text>
          </View>

          <DropdownMenu
            disabled={busy || selecting}
            actions={[
              {
                label: "Select items",
                icon: <SelectAllIcon width={20} height={20} color={colors.secondary} />,
                disabled: itemCount === 0,
                onPress: onSelectItems,
              },
              editAction(onRename, "Rename"),
              deleteAction(onDelete),
            ]}
          />

          <Pressable style={sharedStyles.iconTarget} onPress={onClose} disabled={navigationDisabled}>
            <CloseIcon width={18} height={18} color={colors.muted} />
          </Pressable>
        </View>

        <Animated.ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} style={styles.content} contentContainerStyle={styles.contentInner}>
          {children}
        </Animated.ScrollView>

        <Pressable style={[styles.addButton, busy && sharedStyles.disabled]} onPress={onAdd} disabled={busy || selecting}>
          <AddIcon width={20} height={20} color={colors.onPrimary} />
          <Text style={sharedStyles.primaryButtonText}>Add item</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: colors.overlay,
      justifyContent: "center",
      alignItems: "center",
      padding: spacing.md,
      paddingBottom: navigation.height + spacing.lg,
      zIndex: 10,
    },
    panel: {
      ...sharedStyles.card,
      width: "100%",
      maxWidth: 500,
      maxHeight: "85%",
      borderWidth: 1,
      borderColor: colors.folderBorder,
      gap: spacing.md,
    },
    header: {
      ...sharedStyles.row,
      ...sharedStyles.outline,
      backgroundColor: colors.folderSurface,
      borderColor: colors.folderBorder,
      borderRadius: radius.lg,
      padding: spacing.sm,
      gap: spacing.xs,
    },
    caption: { color: colors.folderMuted },
    content: { flexGrow: 0, flexShrink: 1 },
    contentInner: { gap: spacing.sm },
    addButton: { ...sharedStyles.primaryButton, ...sharedStyles.row, justifyContent: "center", gap: spacing.sm, backgroundColor: colors.folder },
  }),
);
