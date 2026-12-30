import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type StatCardProps = { label: string; value: number; icon: ReactNode; color?: string; backgroundColor?: string; borderColor?: string };

export default function StatCard({ label, value, icon, color, backgroundColor, borderColor }: StatCardProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <View
      style={[
        sharedStyles.outlinedCard,
        styles.card,
        { backgroundColor: backgroundColor ?? colors.surface, borderColor: borderColor ?? colors.border },
      ]}
    >
      <View style={sharedStyles.rowBetween}>
        {icon}
        <Text style={[styles.value, { color: color ?? colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
          {value}
        </Text>
      </View>
      <Text style={sharedStyles.caption} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({
    card: { flex: 1, minWidth: 0, padding: spacing.sm, gap: spacing.xs },
    value: { ...sharedStyles.title, fontSize: 24, flex: 1, minWidth: 0, textAlign: "center", fontVariant: ["tabular-nums"] },
  }),
);
