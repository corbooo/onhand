import type { ReactNode } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useReorder } from "@/context/ReorderContext";
import Sortable from "react-native-sortables";

type SortablePressableProps = {
  children: ReactNode;
  onPress: () => void;
  reorderable: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
};

export default function SortablePressable({ children, onPress, reorderable, disabled = false, style, contentStyle }: SortablePressableProps) {
  const reorder = useReorder();
  if (!reorderable) {
    return (
      <Pressable style={[style, contentStyle]} onPress={onPress} disabled={disabled}>
        {children}
      </Pressable>
    );
  }

  return (
    <Sortable.Handle style={style} mode={disabled ? "non-draggable" : "draggable"}>
      <Sortable.Touchable
        style={contentStyle}
        onTouchesDown={() => {
          if (reorder) reorder.dragged.current = false;
        }}
        onTap={() => {
          if (!disabled && !reorder?.dragged.current) onPress();
        }}
      >
        {children}
      </Sortable.Touchable>
    </Sortable.Handle>
  );
}
