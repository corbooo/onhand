import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type StatCardProps = {
  label: string;
  value: number;
  icon: ReactNode;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
};

export default function StatCard({
  label,
  value,
  icon,
  color = colors.text,
  backgroundColor = colors.surface,
  borderColor = colors.border,
}: StatCardProps) {
  return (
    <View style={[sharedStyles.outlinedCard, styles.card, { backgroundColor, borderColor }]}>
      <View style={sharedStyles.rowBetween}>
        {icon}
        <Text style={[styles.value, { color }]}>{value}</Text>
      </View>
      <Text style={sharedStyles.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  value: {
    ...sharedStyles.title,
    flex: 1,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
});
