import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type StatCardProps = { label: string; value: number; icon: ReactNode; color?: string; backgroundColor?: string; borderColor?: string };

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
        <Text style={[styles.value, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
          {value}
        </Text>
      </View>
      <Text style={sharedStyles.caption} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 0, padding: spacing.sm, gap: spacing.xs },
  value: { ...sharedStyles.title, fontSize: 24, flex: 1, minWidth: 0, textAlign: "center", fontVariant: ["tabular-nums"] },
});
