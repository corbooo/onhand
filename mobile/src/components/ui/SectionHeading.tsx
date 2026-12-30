import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SectionHeadingProps = { title: string; count?: number; reorderable?: boolean; tapHint?: string; action?: ReactNode };

export default function SectionHeading({ title, count, reorderable = false, tapHint, action }: SectionHeadingProps) {
  const hint = [reorderable && "Hold to reorder", tapHint].filter(Boolean).join(" | ");
  return (
    <View style={[sharedStyles.rowBetween, !!hint && { flexWrap: "wrap", gap: spacing.xs }]}>
      <View style={sharedStyles.sectionHeading}>
        <Text style={sharedStyles.sectionTitle}>{title}</Text>
        {count !== undefined && <Text style={sharedStyles.caption}>{count}</Text>}
      </View>

      {!!hint && <Text style={sharedStyles.caption}>{hint}</Text>}

      {action}
    </View>
  );
}
