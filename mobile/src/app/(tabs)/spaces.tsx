import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { apiGet } from "@/lib/api";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type Space = {
  id: string;
  name: string;
  is_personal: boolean
};

export default function SpacesScreen() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    setSpaces([]);
    setError(null);

    if (authLoading) return;

    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    apiGet<Space[]>("/spaces")
      .then((data) => {
        if (active) setSpaces(data);
      })
      .catch((error) => {
        if (active) {
          setError(
            error instanceof Error ? error.message : "Failed to load spaces"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

      return () => {
        active = false;
      };
  }, [userId, authLoading]);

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
          <Link
            key={space.id}
            href={{
              pathname: "/spaces/[spaceId]",
              params: { spaceId: space.id },
            }}
            asChild
          >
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