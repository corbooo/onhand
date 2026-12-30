import { Pressable, StyleSheet, Text, View } from "react-native";

import { FolderIcon } from "@/icons";

import DragHandle from "@/components/ui/DragHandle";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type FolderCardProps = { name: string; itemCount: number; reorderable?: boolean; navigationDisabled?: boolean; onOpen: () => void };

export default function FolderCard({ name, itemCount, reorderable = false, navigationDisabled = false, onOpen }: FolderCardProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <View style={[styles.container, styles.card]}>
      <Pressable style={styles.cover} onPress={onOpen} disabled={navigationDisabled}>
        <FolderIcon width={30} height={30} color={colors.folder} />

        <Text style={styles.count}>
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </Text>
      </Pressable>

      <View style={sharedStyles.row}>
        <Pressable style={[styles.details, { flex: 1 }]} onPress={onOpen} disabled={navigationDisabled}>
          <Text style={sharedStyles.itemTitle} numberOfLines={2}>
            {name}
          </Text>
        </Pressable>

        {reorderable && !navigationDisabled && <DragHandle />}
      </View>
    </View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    container: { minWidth: 0, alignSelf: "stretch" },
    card: { ...sharedStyles.outlinedCard, flexGrow: 1, minHeight: 104, padding: 0, borderColor: colors.folderBorder, overflow: "hidden" },
    cover: {
      ...sharedStyles.rowBetween,
      backgroundColor: colors.folderSurface,
      borderBottomWidth: 1,
      borderBottomColor: colors.folderBorder,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      gap: spacing.xs,
    },
    count: { ...sharedStyles.caption, color: colors.folderMuted, flexShrink: 1, textAlign: "right" },
    details: { flexGrow: 1, minHeight: 48, justifyContent: "center", padding: spacing.sm },
  }),
);
