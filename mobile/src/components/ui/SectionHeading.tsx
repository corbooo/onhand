import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { DragIcon } from "@/icons";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SectionHeadingProps = { title: string; count?: number; reorderable?: boolean; expandable?: boolean; action?: ReactNode };

export default function SectionHeading({ title, count, reorderable = false, expandable = false, action }: SectionHeadingProps) {
  const hint = [reorderable && "Drag to reorder", expandable && "Tap to expand"].filter(Boolean).join(" | ");
  return (
    <View style={[sharedStyles.rowBetween, expandable && { flexWrap: "wrap", gap: spacing.xs }]}>
      <View style={sharedStyles.sectionHeading}>
        <Text style={sharedStyles.sectionTitle}>{title}</Text>
        {count !== undefined && <Text style={sharedStyles.caption}>{count}</Text>}
      </View>

      {!!hint && (
        <View style={[sharedStyles.row, { gap: spacing.xs }]}>
          {reorderable && <DragIcon width={14} height={14} color={colors.muted} />}
          <Text style={sharedStyles.caption}>{hint}</Text>
        </View>
      )}

      {action}
    </View>
  );
}
