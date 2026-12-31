import { Pressable, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import SectionHeading from "@/components/ui/SectionHeading";
import { MoveIcon, TrashIcon } from "@/icons";
import { useTheme } from "@/theme/styles";

type Props = {
  selectedCount: number;
  totalCount: number;
  busy: boolean;
  canMove: boolean;
  onToggleAll: () => void;
  onCancel: () => void;
  onMove: () => void;
  onRemove: () => void;
};

export default function InventorySelectionBar({ selectedCount, totalCount, busy, canMove, onToggleAll, onCancel, onMove, onRemove }: Props) {
  const { colors, sharedStyles } = useTheme();
  const unavailable = busy || selectedCount === 0;
  const moveDisabled = unavailable || !canMove;

  return (
    <View style={sharedStyles.section}>
      <SectionHeading
        title={`${selectedCount} selected`}
        action={
          <View style={sharedStyles.rowMedium}>
            <Pressable disabled={busy} onPress={onToggleAll}>
              <Text style={sharedStyles.actionText}>{selectedCount === totalCount ? "Deselect all" : "Select all"}</Text>
            </Pressable>

            <Pressable disabled={busy} onPress={onCancel}>
              <Text style={sharedStyles.dangerText}>Cancel</Text>
            </Pressable>
          </View>
        }
      />

      <Animated.View
        entering={FadeInDown.duration(180).withInitialValues({ opacity: 0, transform: [{ translateY: 6 }] })}
        style={sharedStyles.rowSmall}
      >
        <Pressable
          disabled={moveDisabled}
          onPress={onMove}
          style={[
            sharedStyles.button,
            sharedStyles.rowSmall,
            sharedStyles.outline,
            { flex: 1, backgroundColor: colors.spaceSurface },
            moveDisabled && sharedStyles.disabled,
          ]}
        >
          <MoveIcon width={20} height={20} color={colors.secondary} />

          <Text style={sharedStyles.actionText}>Move</Text>
        </Pressable>

        <Pressable
          disabled={unavailable}
          onPress={onRemove}
          style={[
            sharedStyles.button,
            sharedStyles.rowSmall,
            sharedStyles.outline,
            { flex: 1, backgroundColor: colors.dangerSurface },
            unavailable && sharedStyles.disabled,
          ]}
        >
          <TrashIcon width={20} height={20} color={colors.danger} />

          <Text style={sharedStyles.dangerText}>Remove</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
