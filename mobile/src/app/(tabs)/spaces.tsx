import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import SpacesIcon from "@/assets/icons/spaces.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import ForwardIcon from "@/assets/icons/forward.svg";

import LoadingIndicator from "@/components/LoadingIndicator";

import { useSpaces } from "@/hooks/useSpaces";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SpacesScreen() {
  const { spaces, loading, error, userId, authLoading } = useSpaces();

  const personalSpace = spaces.find((space) => space.is_personal);
  const sharedSpaces = spaces.filter((space) => !space.is_personal);

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <View style={styles.page}>
        <View style={styles.header}>
          <Text style={[sharedStyles.title, { color: colors.secondary }]}>
            Spaces
          </Text>

          <SpacesIcon width={30} height={30} color={colors.secondary} />
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>
            Your world, organized.
          </Text>
        </View>

        <View style={styles.divider} />

        {authLoading || loading ? (
          <LoadingIndicator />
        ) : !userId ? (
          <View style={styles.welcome}>
            <PersonalIcon width={72} height={72} color={colors.secondary} />

            <Text style={styles.emptyTitle}>
              Make it yours.
            </Text>

            <Text style={styles.emptyText}>
              Create your own personal workspace, stay organized,
              and bring others along.
            </Text>

            <Link href="/sign-in" asChild>
              <Pressable style={styles.welcomeButton}>
                <Text style={styles.welcomeButtonText}>
                  Sign in or get started
                </Text>
              </Pressable>
            </Link>
          </View>
        ) : error ? (
          <Text style={styles.subtitle}>{error}</Text>
        ) : (
          <View style={styles.workspace}>
            <Text style={styles.sectionLabel}>PERSONAL SPACE</Text>

            {personalSpace ? (
              <Link href={{ pathname: "/spaces/[spaceId]", params: { spaceId: personalSpace.id } }} asChild >
                <Pressable style={sharedStyles.card}>
                  <View style={styles.header}>
                    <PersonalIcon width={36} height={36} color={colors.secondary} />
                    <ForwardIcon width={18} height={18} color={colors.muted} />
                  </View>

                  <Text style={styles.spaceTitle}>
                    {personalSpace.name}
                  </Text>

                  <Text style={styles.subtitle}>
                    A space that's entirely yours.
                  </Text>

                  <View style={styles.cardDivider} />

                  <Text style={styles.subtitle}>
                    Organize your everyday life.
                  </Text>

                  <Text style={styles.explore}>
                    Explore your space
                  </Text>
                </Pressable>
              </Link>
            ) : (
              <Text style={styles.subtitle}>
                Your personal space is unavailable.
              </Text>
            )}

            <View style={styles.sharedSection}>
              <Text style={styles.sectionLabel}>
                SHARED SPACES
              </Text>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sharedContent}>
                  {sharedSpaces.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <SharedIcon width={48} height={48} color={colors.secondary} />

                      <Text style={styles.emptyTitle}>
                        Better together.
                      </Text>

                      <Text style={styles.emptyText}>
                        From family shopping to shared projects,
                        keep everyone on the same page.
                      </Text>

                      <Text style={styles.emptyHint}>
                        Your shared spaces will live here.
                      </Text>
                    </View>
                  ) : (
                    sharedSpaces.map((space) => (
                      <Link key={space.id} href={{ pathname: "/spaces/[spaceId]", params: { spaceId: space.id } }} asChild >
                        <Pressable style={styles.sharedCard}>
                            <SharedIcon width={32} height={32} color={colors.secondary} />

                            <View style={{ flex: 1 }}>
                              <Text style={styles.cardTitle}>
                                {space.name}
                              </Text>
                              <Text style={styles.subtitle}>
                                Shared space
                              </Text>
                            </View>

                            <ForwardIcon width={16} height={16} color={colors.muted} />
                        </Pressable>
                      </Link>
                      ))
                    )}
              </ScrollView>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingBottom: 90,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  hero: {
    marginTop: 24,
    marginBottom: 24,
    gap: 8,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: 24,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 8,
  },
  welcome: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 12,
  },
  welcomeButton: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginTop: 8,
  },
  welcomeButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: "600",
  },
  workspace: {
    flex: 1,
    minHeight: 0,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.5,
    color: colors.muted,
    marginBottom: 12,
  },
  spaceTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
    marginTop: 16,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 16,
  },
  explore: {
    color: colors.secondary,
    fontWeight: "600",
    marginTop: 16,
  },
  sharedSection: {
    flex: 1,
    minHeight: 0,
    marginTop: 24,
  },
  sharedContent: {
    gap: 10,
  },
  sharedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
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
  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  emptyText: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 21,
  },
  emptyHint: {
    color: colors.secondary,
    textAlign: "center",
    fontWeight: "500",
  },
});