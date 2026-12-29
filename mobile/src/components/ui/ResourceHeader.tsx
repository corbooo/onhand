import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type ResourceHeaderProps = { icon: ReactNode; spaceName: string; title: string; summary?: ReactNode; onLayout?: (event: LayoutChangeEvent) => void };

export default function ResourceHeader({ icon, spaceName, title, summary, onLayout }: ResourceHeaderProps) {
  return (
    <View style={[sharedStyles.headerRow, styles.header]} onLayout={onLayout}>
      <View style={styles.icon}>{icon}</View>

      <View style={sharedStyles.itemDetails}>
        <Text style={sharedStyles.resourceLabel}>{spaceName}</Text>

        <Text style={styles.title}>{title}</Text>

        {summary != null && <Text style={sharedStyles.caption}>{summary}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginBottom: spacing.sm },
  icon: { ...sharedStyles.center, width: 40, height: 40, backgroundColor: colors.surface, borderRadius: radius.sm },
  title: { ...sharedStyles.title, fontSize: 26 },
});
