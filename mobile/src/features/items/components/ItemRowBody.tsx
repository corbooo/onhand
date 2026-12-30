import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import SortablePressable from "@/components/ui/SortablePressable";

import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ItemRowBodyProps = { children: ReactNode; reorderable: boolean; onOpen: () => void };

export default function ItemRowBody({ children, reorderable, onOpen }: ItemRowBodyProps) {
  return (
    <SortablePressable style={styles.container} contentStyle={styles.body} onPress={onOpen} reorderable={reorderable}>
      {children}
    </SortablePressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minWidth: 0, alignSelf: "stretch" },
  body: { ...sharedStyles.row, flexGrow: 1, minWidth: 0, gap: spacing.xs },
});
