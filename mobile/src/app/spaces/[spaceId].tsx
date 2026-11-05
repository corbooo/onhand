import { Link, Stack } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";
import { shoppingLists } from "@/data/sample";

export default function SpaceDetailScreen() {
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "Personal" }} />

      <Text style={styles.title}>Personal</Text>
      <Text style={styles.subtitle}>Your private space</Text>

      <Text style={styles.section}>Shopping Lists</Text>

      {shoppingLists
        .filter((list) => list.spaceId === "personal")
        .map((list) => (
          <Link key={list.id} href={{ pathname: "/lists/[listId]", params: { listId: list.id },}} asChild>
            <Pressable style={styles.card}>
              <Text style={styles.cardTitle}>{list.name}</Text>
              <Text style={styles.subtitle}>Shopping List</Text>
            </Pressable>
          </Link>
        ))}
        </View>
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
    marginTop: 6,
  },
  section: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    marginTop: 32,
    marginBottom: 12,
  },
  card: {
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
});