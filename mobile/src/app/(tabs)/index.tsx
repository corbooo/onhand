import { Link } from "expo-router";
import { Image, Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLists } from "@/context/ListsContext";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function HomeScreen() {
  const { lists } = useLists();
  const quickList = lists[0];

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Image source={require("../../../assets/images/wordmark.png")} style={styles.brand} resizeMode="contain"/>
      <Text style={[sharedStyles.title, styles.title]}>Home</Text>
      <Text style={styles.subtitle}>Pick up where you left off.</Text>

      <Text style={styles.section}>Quick access</Text>

      {quickList ? (
        <Link
          href={{
            pathname: "/lists/[listId]",
            params: { listId: quickList.id },
          }}
          asChild
        >
          <Pressable style={sharedStyles.card}>
            <Text style={styles.cardTitle}>{quickList.name}</Text>
            <Text style={styles.subtitle}>List</Text>
          </Pressable>
        </Link>
      ) : (
        <Text style={styles.subtitle}>
          No lists yet. Create one in Spaces.
        </Text>
      )}
      
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  brand: {
    width: 165,
    height: 55,
    alignSelf: "flex-start",
  },
  title: {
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
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
});