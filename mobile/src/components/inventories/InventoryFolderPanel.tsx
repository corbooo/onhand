
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ScrollView } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import type { AnimatedRef } from "react-native-reanimated";

import CloseIcon from "@/assets/icons/close.svg";
import FolderIcon from "@/assets/icons/folder.svg";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { navigation, radius, spacing } from "@/theme/tokens";

type InventoryFolderPanelProps = {
  name: string;
  itemCount: number;
  children: ReactNode;
  scrollRef: AnimatedRef<ScrollView>;
  busy?: boolean;
  navigationDisabled?: boolean;
  onAdd: () => void;
  onClose: () => void;
};

export default function InventoryFolderPanel({
  name,
  itemCount,
  children,
  scrollRef,
  busy = false,
  navigationDisabled = busy,
  onAdd,
  onClose,
}: InventoryFolderPanelProps) {
  return (
    <Animated.View entering={FadeIn.duration(150)} style={styles.overlay}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        disabled={navigationDisabled}
      />

      <Animated.View entering={FadeInDown.duration(200)} style={styles.panel}>
        <View style={styles.header}>
          <FolderIcon width={32} height={32} color={colors.folder} />

          <View style={sharedStyles.itemDetails}>
            <Text style={sharedStyles.sectionTitle}>{name}</Text>
            <Text style={[sharedStyles.caption, styles.caption]}>
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </Text>
          </View>

          <Pressable
            style={sharedStyles.iconTarget}
            onPress={onClose}
            disabled={navigationDisabled}
          >
            <CloseIcon width={18} height={18} color={colors.muted}/>
          </Pressable>
        </View>

        <Animated.ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          style={styles.content}
        >
          {children}
        </Animated.ScrollView>

        <Pressable
          style={styles.addButton}
          onPress={onAdd}
          disabled={busy}
        >
          <Text style={sharedStyles.primaryButtonText}>
            + Add item
          </Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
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
    backgroundColor: colors.folderSurface,
    borderRadius: radius.sm,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  caption: {
    color: colors.folderMuted,
  },
  content: {
    flexGrow: 0,
    flexShrink: 1,
  },
  addButton: {
    ...sharedStyles.primaryButton,
    backgroundColor: colors.folder,
  },
});
