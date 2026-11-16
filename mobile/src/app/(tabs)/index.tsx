import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import OnHandWordmark from "@/assets/images/wordmark.svg";
import AccountIcon from "@/assets/icons/account.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import ForwardIcon from "@/assets/icons/forward.svg";

import LoadingIndicator from "@/components/LoadingIndicator";

import { useSpaces } from "@/hooks/useSpaces";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function HomeScreen() {
  const { spaces, loading, error, userId } = useSpaces();
  const previewSpaces = spaces.slice(0, 4);

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <OnHandWordmark width="100%" height={112} />
          </View>
          
          <Link href="/(tabs)/settings" asChild>
            <Pressable style={styles.account}>
              <AccountIcon width={26} height={26} color={colors.text} />
            </Pressable>
          </Link>
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>
            Life, <Text style={styles.accent}>within reach.</Text>
          </Text>

          <Text style={[styles.subtitle, { textAlign: "center" }]}>
            Everything in one place.
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Your spaces
          </Text>

          <Link href="/(tabs)/spaces" style={styles.viewAll}>
            View all
          </Link>
        </View>

        {loading ? (
          <LoadingIndicator />
        ) : error ? (
          <Text style={styles.subtitle}>{error}</Text>
        ) : !userId ? (
          <View style={styles.emptyCard}>
            <PersonalIcon width={48} height={48} color={colors.secondary} />

            <Text style={styles.emptyTitle}>
              You're not signed in
            </Text>

            <Link href="/sign-in" style={styles.emptyHint}>
              Sign in or create an account
            </Link>
          </View>
        ) : previewSpaces.length === 0 ? (
          <View style={styles.emptyCard}>
            <PersonalIcon width={48} height={48} color={colors.secondary} />

            <Text style={styles.emptyTitle}>
              No spaces available
            </Text>

            <Link href="/(tabs)/spaces" style={styles.emptyHint}>
              View your spaces
            </Link>
          </View>
        ) : (
          <View style={styles.spaces}>
            {previewSpaces.map((space) => {
              const Icon = space.is_personal ? PersonalIcon : SharedIcon;

              return (
                <Link key={space.id} href={{ pathname: "/spaces/[spaceId]", params: { spaceId: space.id } }} asChild>
                  <Pressable style={StyleSheet.flatten([ sharedStyles.card, styles.spaceCard, previewSpaces.length === 1 && { width: "100%" } ])}>
                    <View style={styles.cardHeader}>
                      <Icon width={32} height={32} color={colors.secondary} />
                      <ForwardIcon width={16} height={16} color={colors.muted} />
                    </View>

                    <Text style={styles.cardTitle}>
                      {space.name}
                    </Text>

                    <Text style={styles.subtitle}>
                      {space.is_personal ? "Private space" : "Shared space"}
                    </Text>
                  </Pressable>
                </Link>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 110,
  },
  header: {
    alignItems: "center",
    position: "relative",
    paddingTop: 49,
  },
  brand: {
    width: "95%",
    maxWidth: 340,
  },
  account: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    position: "absolute",
    right: 0,
    top: 0,
  },
  hero: {
    alignItems: "center",
    marginTop: 12,
    marginBottom: 32,
    gap: 8,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  accent: {
    color: colors.primary,
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: colors.text,
  },
  viewAll: {
    color: colors.secondary,
    fontWeight: "500",
  },
  spaces: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  spaceCard: {
    width: "48%",
    gap: 8,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  emptyCard: {
    alignItems: "center",
    padding: 24,
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyHint: {
    fontSize: 14,
    color: colors.secondary,
    textAlign: "center",
    fontWeight: "600",
  },
});