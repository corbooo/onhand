import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type EmptyStateProps = { icon?: ReactNode; title: string; hint: string; onPress?: () => void; variant?: "card" | "page" };

export default function EmptyState({ icon, title, hint, onPress, variant = "card" }: EmptyStateProps) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <View style={[styles.container, variant === "card" ? styles.card : styles.page]}>
      {icon}
      <Text style={[sharedStyles.sectionTitle, sharedStyles.centeredText]}>{title}</Text>

      {onPress ? (
        <Pressable onPress={onPress}>
          <Text style={[sharedStyles.actionText, sharedStyles.centeredText]}>{hint}</Text>
        </Pressable>
      ) : (
        <Text style={[sharedStyles.caption, sharedStyles.centeredText]}>{hint}</Text>
      )}
    </View>
  );
}

const useStyles = createThemedStyles(({ colors }) =>
  StyleSheet.create({
    container: { alignItems: "center", justifyContent: "center", padding: spacing.lg, gap: spacing.md },
    card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
    page: { flex: 1 },
  }),
);
