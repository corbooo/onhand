import type { ReactNode } from "react";
import { Text, View } from "react-native";

import DragIcon from "@/assets/icons/drag.svg";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SectionHeadingProps = {
  title: string;
  count?: number;
  reorderable?: boolean;
  action?: ReactNode;
};

export default function SectionHeading({ title, count, reorderable = false, action }: SectionHeadingProps) {
  return (
    <View style={sharedStyles.rowBetween}>
      <View style={sharedStyles.sectionHeading}>
        <Text style={sharedStyles.sectionTitle}>{title}</Text>
        {count !== undefined && <Text style={sharedStyles.caption}>{count}</Text>}
      </View>

      {reorderable && (
        <View style={[sharedStyles.row, { gap: spacing.xs }]}>
          <DragIcon width={14} height={14} color={colors.muted} />
          <Text style={sharedStyles.caption}>Hold to reorder</Text>
        </View>
      )}

      {action}
    </View>
  );
}
