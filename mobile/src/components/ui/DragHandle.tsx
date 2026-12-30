import { View } from "react-native";
import Sortable from "react-native-sortables";

import { DragIcon } from "@/icons";

import { useTheme } from "@/theme/styles";

export default function DragHandle() {
  const { colors, sharedStyles } = useTheme();

  return (
    <Sortable.Handle>
      <View style={[sharedStyles.iconTarget, { width: 56 }]}>
        <DragIcon width={26} height={26} color={colors.muted} />
      </View>
    </Sortable.Handle>
  );
}
