import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ResourceHeaderProps = {
  icon: ReactNode;
  spaceName: string;
  title: string;

  onLayout?: (event: LayoutChangeEvent) => void;
};

export default function ResourceHeader({ icon, spaceName, title, onLayout }: ResourceHeaderProps) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <View style={[sharedStyles.headerRow, styles.header]} onLayout={onLayout}>
      {icon}

      <View style={sharedStyles.itemDetails}>
        <Text style={sharedStyles.resourceLabel}>{spaceName}</Text>

        <Text style={styles.title}>{title}</Text>
      </View>
    </View>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({ header: { gap: spacing.sm, marginBottom: spacing.sm }, title: { ...sharedStyles.title, fontSize: 28 } }),
);
