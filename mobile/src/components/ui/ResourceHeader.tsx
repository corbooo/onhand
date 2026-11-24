import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ResourceHeaderProps = {
  icon: ReactNode;
  spaceName: string;
  title: string;
  summary?: ReactNode;
  children?: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
};

export default function ResourceHeader({
  icon,
  spaceName,
  title,
  summary,
  children,
  onLayout,
}: ResourceHeaderProps) {
  return (
    <View style={styles.header} onLayout={onLayout}>
      <View style={styles.identity}>
        {icon}

        <Text style={styles.separator}>·</Text>

        <Text style={sharedStyles.resourceLabel}>{spaceName}</Text>
      </View>

      <Text style={[sharedStyles.title, styles.centeredText]}>{title}</Text>

      {summary != null && (
        <Text style={[sharedStyles.subtitle, styles.centeredText]}>{summary}</Text>
      )}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  separator: {
    color: colors.muted,
  },
  centeredText: {
    textAlign: "center",
    width: "100%",
  },
});
