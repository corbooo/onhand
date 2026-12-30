import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import SortablePressable from "@/components/ui/SortablePressable";

import { createThemedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ItemRowBodyProps = { children: ReactNode; reorderable: boolean; onOpen: () => void };

export default function ItemRowBody({ children, reorderable, onOpen }: ItemRowBodyProps) {
  const styles = useStyles();

  return (
    <SortablePressable style={styles.container} contentStyle={styles.body} onPress={onOpen} reorderable={reorderable}>
      {children}
    </SortablePressable>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({
    container: { flex: 1, minWidth: 0, alignSelf: "stretch" },
    body: { ...sharedStyles.row, flexGrow: 1, minWidth: 0, gap: spacing.xs },
  }),
);
