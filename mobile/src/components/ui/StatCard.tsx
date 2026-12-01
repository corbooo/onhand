import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, spacing } from "@/theme/tokens";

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
    <View style={[sharedStyles.card, styles.card, { backgroundColor, borderColor }]}>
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    borderWidth: 1,
  },
  value: {
    flex: 1,
    textAlign: "center",
    fontSize: fontSize.title,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
