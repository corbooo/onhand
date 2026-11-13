import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import OnHandWordmark from "@/assets/images/wordmark.svg";

export default function HomeScreen() {
  return (
    <SafeAreaView style={sharedStyles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <OnHandWordmark width={165} height={62}/>
        <Text style={[sharedStyles.title, styles.title]}>Home</Text>
        <Text style={styles.subtitle}>Pick up where you left off.</Text>

        <Text style={styles.section}>Quick access</Text>

        <Link href="/(tabs)/spaces" asChild>
          <Pressable style={sharedStyles.card}>
            <Text style={styles.cardTitle}>Your Spaces</Text>
            <Text style={styles.subtitle}>Open your saved shopping lists</Text>
          </Pressable>
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  content: {
    paddingBottom: 110,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
});