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
};

export default function StatCard({ label, value, icon, color = colors.text }: StatCardProps) {
  return (
    <View style={[sharedStyles.card, styles.card]}>
      <View style={[sharedStyles.row, styles.valueRow]}>
        {icon}

        <Text style={[sharedStyles.sectionTitle, { color }]}>
          {value}
        </Text>
      </View>

      <Text style={sharedStyles.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  valueRow: {
    gap: spacing.sm,
  },
});