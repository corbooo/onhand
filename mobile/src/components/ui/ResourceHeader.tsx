import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type ResourceHeaderProps = {
  icon: ReactNode;
  spaceName: string;
  title: string;
  summary?: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
};

export default function ResourceHeader({
  icon,
  spaceName,
  title,
  summary,
  onLayout,
}: ResourceHeaderProps) {
  return (
    <View
      style={[sharedStyles.row, styles.header]}
      onLayout={onLayout}
    >
      <View style={styles.icon}>{icon}</View>

      <View style={sharedStyles.itemDetails}>
        <Text style={sharedStyles.resourceLabel}>
          {spaceName}
        </Text>

        <Text style={sharedStyles.title}>{title}</Text>

        {summary != null && (
          <Text style={sharedStyles.caption}>{summary}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  icon: {
    ...sharedStyles.iconTarget,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
  },
});
