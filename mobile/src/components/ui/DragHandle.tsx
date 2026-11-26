import { View } from "react-native";
import Sortable from "react-native-sortables";

import DragIcon from "@/assets/icons/drag.svg";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function DragHandle() {
  return (
    <Sortable.Handle>
      <View style={sharedStyles.iconTarget}>
        <DragIcon width={20} height={20} color={colors.muted} />
      </View>
    </Sortable.Handle>
  );
}
