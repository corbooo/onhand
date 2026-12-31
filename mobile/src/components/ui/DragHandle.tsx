import { View, type StyleProp, type ViewStyle } from "react-native";
import Sortable from "react-native-sortables";

import { DragIcon } from "@/icons";
import { useTheme } from "@/theme/styles";

export default function DragHandle({ style, targetStyle }: { style?: StyleProp<ViewStyle>; targetStyle?: StyleProp<ViewStyle> }) {
  const { colors, sharedStyles } = useTheme();

  return (
    <Sortable.Handle style={style}>
      <View style={[sharedStyles.iconTarget, { alignItems: "flex-end", paddingRight: 4 }, targetStyle]}>
        <DragIcon width={30} height={30} color={colors.muted} />
      </View>
    </Sortable.Handle>
  );
}
