import { Link } from "expo-router";
import { Image, Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <Image source={require("../../../assets/images/wordmark.png")} style={styles.brand} resizeMode="contain"/>
      <Text style={styles.title}>Home</Text>
      <Text style={styles.subtitle}>Pick up where you left off.</Text>

      <Text style={styles.section}>Recently opened</Text>

      <Link href={{ pathname: "/lists/[listId]", params: { listId: "groceries" },}} asChild>
        <Pressable style={styles.card}>
          <Text style={styles.cardTitle}>Groceries</Text>
          <Text style={styles.subtitle}>Personal · Sample list</Text>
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
  brand: {
    width: 165,
    height: 55,
    alignSelf: "flex-start",
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
    marginTop: 24,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 4,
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