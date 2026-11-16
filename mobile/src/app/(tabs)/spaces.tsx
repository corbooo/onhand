import { Link } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSpaces } from "@/hooks/useSpaces";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SpacesScreen() {
  const { spaces, loading, error, userId, authLoading } = useSpaces();

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Text style={sharedStyles.title}>Spaces</Text>
      <Text style={styles.subtitle}>
        Your personal and shared spaces.
      </Text>

      {authLoading || loading ? (
        <Text style={styles.subtitle}>Loading spaces...</Text>
      ) : !userId ? (
        <Text style={styles.subtitle}>Sign in to view your spaces.</Text>
      ) : error ? (
        <Text style={styles.subtitle}>Error: {error}</Text>
      ) : spaces.length === 0 ? (
        <Text style={styles.subtitle}>No spaces found.</Text>
      ) : (
        spaces.map((space) => (
          <Link key={space.id} href={{ pathname: "/spaces/[spaceId]", params: { spaceId: space.id }, }} asChild>
            <Pressable style={StyleSheet.flatten([sharedStyles.card, styles.card])}>
              <Text style={styles.cardTitle}>{space.name}</Text>
              <Text style={styles.subtitle}>
                {space.is_personal ? "Private space" : "Space"}
              </Text>
            </Pressable>
          </Link>
        ))
      )}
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