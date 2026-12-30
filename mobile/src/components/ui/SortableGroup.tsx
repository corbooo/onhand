import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import type { ScrollView } from "react-native";
import type { AnimatedRef } from "react-native-reanimated";
import { useReorder } from "@/context/ReorderContext";
import { usePreferences } from "@/context/PreferencesContext";
import Sortable from "react-native-sortables";

import { createThemedStyles } from "@/theme/styles";
import { radius } from "@/theme/tokens";

type SortableGroupProps<T> = {
  data: T[];
  columns?: number;
  gap?: number;
  scrollRef: AnimatedRef<ScrollView>;
  disabled?: boolean;
  holdToReorder?: boolean;
  keyExtractor?: (item: T) => string;
  onReorder: (items: T[]) => void | Promise<void>;
  renderItem: (item: T, index: number) => ReactNode;
};

function getItemKey(item: { id: string }): string {
  return item.id;
}

export default function SortableGroup<T extends { id: string }>({
  columns = 1,
  gap = 0,
  data,
  scrollRef,
  disabled = false,
  holdToReorder = false,
  keyExtractor = getItemKey,
  onReorder,
  renderItem,
}: SortableGroupProps<T>) {
  const styles = useStyles();

  const reorder = useReorder();
  const { holdDelay } = usePreferences();
  const dragActivationDelay = holdToReorder ? holdDelay : 150;

  return (
    <Sortable.Grid
      columns={columns}
      rowGap={gap}
      columnGap={gap}
      data={data}
      overDrag="none"
      keyExtractor={keyExtractor}
      scrollableRef={scrollRef}
      sortEnabled={!disabled && data.length > 1}
      dragActivationDelay={dragActivationDelay}
      activeItemScale={1.035}
      activeItemShadowOpacity={0.35}
      inactiveItemOpacity={0.56}
      showDropIndicator
      customHandle
      dropIndicatorStyle={styles.dropIndicator}
      onDragStart={() => {
        if (reorder) {
          reorder.dragged.current = true;
          reorder.setDragging(true);
        }
      }}
      onDragEnd={({ data, fromIndex, toIndex }) => {
        reorder?.setDragging(false);
        if (fromIndex !== toIndex) {
          void onReorder(data);
        }
      }}
      renderItem={({ item, index }) => <View style={styles.draggableItem}>{renderItem(item, index)}</View>}
    />
  );
}

const useStyles = createThemedStyles(({ colors }) =>
  StyleSheet.create({
    draggableItem: { backgroundColor: colors.surface, borderRadius: radius.lg },
    dropIndicator: { borderWidth: 1, backgroundColor: colors.selection, borderColor: colors.secondary, borderRadius: radius.lg },
  }),
);
