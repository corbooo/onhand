import { Link } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";

export default function SpacesScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Spaces</Text>
      <Text style={styles.subtitle}>
        Your personal and shared spaces.
      </Text>

      <Link href="/spaces/personal" asChild>
        <Pressable style={styles.card}>
          <Text style={styles.cardTitle}>Personal</Text>
          <Text style={styles.subtitle}>Private space</Text>
        </Pressable>
      </Link>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: 24,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 8,
  },
  card: {
    padding: 20,
    marginTop: 24,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
});