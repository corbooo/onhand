import { useRef, type ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";

import DragHandle from "@/components/ui/DragHandle";

import { createThemedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ItemRowBodyProps = { children: ReactNode; reorderable: boolean; onOpen: () => void; onLongPress?: () => void };

export default function ItemRowBody({ children, reorderable, onOpen, onLongPress }: ItemRowBodyProps) {
  const styles = useStyles();

  const longPressHandled = useRef(false);

  function handlePress() {
    if (!longPressHandled.current) {
      onOpen();
    }
  }

  function handleLongPress() {
    longPressHandled.current = true;
    onLongPress?.();
  }

  return (
    <>
      <Pressable
        style={styles.body}
        onPressIn={() => {
          longPressHandled.current = false;
        }}
        onPress={handlePress}
        onLongPress={onLongPress ? handleLongPress : undefined}
        delayLongPress={350}
      >
        {children}
      </Pressable>

      {reorderable && <DragHandle style={{ marginRight: -spacing.sm }} />}
    </>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({ body: { ...sharedStyles.row, flex: 1, minWidth: 0, alignSelf: "stretch", gap: spacing.xs } }),
);
