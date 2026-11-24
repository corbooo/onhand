import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import SharedIcon from "@/assets/icons/shared_space.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";

import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import PageHeader from "@/components/ui/PageHeader";
import SpaceCard from "@/components/spaces/SpaceCard";

import { useSpaces } from "@/features/spaces/hooks/useSpaces";

import { useScreenActions } from "@/context/MenuContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function SpacesScreen() {
  const { spaces, loading, error, userId, authLoading } = useSpaces();
  const router = useRouter();

  const personalSpace = spaces.find((space) => space.is_personal);
  const sharedSpaces = spaces.filter((space) => !space.is_personal);

  useScreenActions([
    {
      label: "new Space",
      enabled: false,
    },
  ]);

  return (
    <SafeAreaView style={[sharedStyles.screen, sharedStyles.topLevelScreen]}>
      <View style={styles.page}>
        <PageHeader
          title="Spaces"
          titleColor={colors.secondary}
          icon={<SpacesIcon width={30} height={30} color={colors.secondary} />}
        />

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Organize your way.</Text>
        </View>

        <View style={sharedStyles.divider} />

        {authLoading || loading ? (
          <LoadingIndicator />
        ) : !userId ? (
          <EmptyState
            icon={<PersonalIcon width={72} height={72} color={colors.secondary} />}
            title="Welcome to onhand"
            hint="Sign in or create an account"
            onPress={() => router.push("/sign-in")}
            variant="page"
          />
        ) : error ? (
          <Text style={[sharedStyles.subtitle, styles.subtitle]}>{error}</Text>
        ) : (
          <View style={styles.workspace}>
            {personalSpace ? (
              <SpaceCard space={personalSpace} />
            ) : (
              <Text style={sharedStyles.subtitle}>Your personal space is unavailable.</Text>
            )}

            <View style={styles.sharedSection}>
              <Text style={sharedStyles.sectionLabel}>Shared Spaces</Text>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.sharedContent}
              >
                {sharedSpaces.length === 0 ? (
                  <EmptyState
                    icon={<SharedIcon width={48} height={48} color={colors.secondary} />}
                    title="No shared spaces yet"
                    hint="Spaces you share will appear here"
                  />
                ) : (
                  sharedSpaces.map((space) => <SpaceCard key={space.id} space={space} />)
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
  hero: {
    marginBottom: 24,
    gap: 8,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    marginTop: 8,
  },
  workspace: {
    flex: 1,
    minHeight: 0,
  },
  sharedSection: {
    flex: 1,
    minHeight: 0,
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  sharedContent: {
    gap: spacing.md,
  },
});
