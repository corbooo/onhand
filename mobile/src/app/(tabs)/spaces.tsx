import { Link } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SpacesScreen() {
  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Text style={sharedStyles.title}>Spaces</Text>
      <Text style={styles.subtitle}>
        Your personal and shared spaces.
      </Text>

      <Link href="/spaces/personal" asChild>
        <Pressable style={StyleSheet.flatten([sharedStyles.card, styles.card])}>
          <Text style={styles.cardTitle}>Personal</Text>
          <Text style={styles.subtitle}>Private space</Text>
        </Pressable>
      </Link>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    color: colors.muted,
    marginTop: 8,
  },
  card: {
    marginTop: 24,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
});