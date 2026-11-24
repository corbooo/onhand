import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type PageHeaderProps = {
  title: string;
  icon: ReactNode;
  subtitle?: string;
  titleColor?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
};

export default function PageHeader({
  title,
  icon,
  subtitle,
  titleColor = colors.text,
  onLayout,
}: PageHeaderProps) {
  return (
    <View style={styles.header} onLayout={onLayout}>
      <View style={styles.info}>
        <Text style={[sharedStyles.title, { color: titleColor }]}>{title}</Text>

        {subtitle && <Text style={sharedStyles.subtitle}>{subtitle}</Text>}
      </View>

      {icon}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
});
