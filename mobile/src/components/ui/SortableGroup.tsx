import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import type { ScrollView } from "react-native";
import type { AnimatedRef } from "react-native-reanimated";
import Sortable from "react-native-sortables";

import { colors } from "@/theme/colors";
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
  // Item drags start after the tap recognizer's 500 ms window.
  const dragActivationDelay = holdToReorder ? 550 : 150;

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
      activeItemScale={1.02}
      inactiveItemOpacity={1}
      showDropIndicator
      customHandle
      dropIndicatorStyle={styles.dropIndicator}
      onDragEnd={({ data, fromIndex, toIndex }) => {
        if (fromIndex !== toIndex) {
          void onReorder(data);
        }
      }}
      renderItem={({ item, index }) => <View style={styles.draggableItem}>{renderItem(item, index)}</View>}
    />
  );
}

const styles = StyleSheet.create({
  draggableItem: { backgroundColor: colors.surface, borderRadius: radius.lg },
  dropIndicator: { backgroundColor: colors.selection, borderColor: colors.secondary, borderRadius: radius.lg },
});
