import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SectionHeadingProps = { title: string; count?: number; action?: ReactNode };

export default function SectionHeading({ title, count, action }: SectionHeadingProps) {
  const { sharedStyles } = useTheme();

  return (
    <View style={[sharedStyles.rowBetween, { flexWrap: "wrap", gap: spacing.xs }]}>
      <View style={sharedStyles.sectionHeading}>
        <Text style={sharedStyles.sectionTitle}>{title}</Text>

        {count !== undefined && <Text style={sharedStyles.caption}>{count}</Text>}
      </View>

      {action}
    </View>
  );
}
