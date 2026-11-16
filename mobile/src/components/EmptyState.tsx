import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  hint: string;
  onPress?: () => void;
  variant?: "card" | "page";
};

export default function EmptyState({ icon, title, hint, onPress, variant = "card"}: EmptyStateProps) {
  return (
    <View style={[styles.container, variant === "card" ? styles.card : styles.page]}>
      {icon}

      <Text style={styles.title}>{title}</Text>

      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button">
          <Text style={styles.hint}>{hint}</Text>
        </Pressable>
      ) : (
        <Text style={styles.hint}>{hint}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  page: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  hint: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.secondary,
    textAlign: "center",
  },
});