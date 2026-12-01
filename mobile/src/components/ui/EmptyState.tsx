import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  hint: string;
  onPress?: () => void;
  variant?: "card" | "page";
};

export default function EmptyState({
  icon,
  title,
  hint,
  onPress,
  variant = "card",
}: EmptyStateProps) {
  return (
    <View style={[styles.container, variant === "card" ? styles.card : styles.page]}>
      {icon}
      <Text style={[sharedStyles.sectionTitle, styles.centered]}>{title}</Text>

      {onPress ? (
        <Pressable onPress={onPress}>
          <Text style={[sharedStyles.actionText, styles.centered]}>{hint}</Text>
        </Pressable>
      ) : (
        <Text style={[sharedStyles.caption, styles.centered]}>{hint}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  centered: {
    textAlign: "center",
  },
  page: {
    flex: 1,
  },
});
