import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import SharedIcon from "@/assets/icons/shared_space.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import PageHeader from "@/components/ui/PageHeader";
import SpaceCard from "@/components/spaces/SpaceCard";

import { useSpaces } from "@/features/spaces/hooks/useSpaces";

import { useScreenActions } from "@/context/MenuContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, spacing } from "@/theme/tokens";

export default function SpacesScreen() {
  const {
    spaces,
    loading,
    refreshing,
    error,
    refreshError,
    userId,
  } = useSpaces();
  const router = useRouter();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const personalSpace = spaces.find((space) => space.is_personal);
  const sharedSpaces = spaces.filter((space) => !space.is_personal);

  useScreenActions([
    {
      id: "create-space",
      label: "New Space",
      enabled: false,
    },
  ]);

  return (
    <SafeAreaView style={[sharedStyles.screen, sharedStyles.topLevelScreen]}>
      {refreshing && !loading && (
        <Text style={sharedStyles.caption}>
          Connecting...
        </Text>
      )}

      {refreshError && (
        <Text style={sharedStyles.caption}>
          Showing saved data
        </Text>
      )}

      <CollapsibleTopBar
        title="Spaces"
        icon={<SpacesIcon width={26} height={26} color={colors.secondary} />}
        animatedStyle={compactHeaderStyle}
      />

      <Animated.ScrollView
        contentContainerStyle={[sharedStyles.scrollContent, styles.page]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View onLayout={handleHeaderLayout}>
          <PageHeader
            title="Spaces"
            titleColor={colors.secondary}
            icon={<SpacesIcon width={30} height={30} color={colors.secondary} />}
          />

          <View style={styles.hero}>
            <Text style={styles.heroTitle}>Organize your way.</Text>
          </View>

          <View style={sharedStyles.divider} />
        </View>

        {loading ? (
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
          <Text style={sharedStyles.subtitle}>{error}</Text>
        ) : (
          <>
            {personalSpace ? (
              <SpaceCard space={personalSpace} />
            ) : (
              <Text style={sharedStyles.subtitle}>Your personal space is unavailable.</Text>
            )}

            <View style={styles.sharedSection}>
              <Text style={sharedStyles.sectionLabel}>Shared Spaces</Text>

              {sharedSpaces.length === 0 ? (
                <EmptyState
                  icon={<SharedIcon width={48} height={48} color={colors.secondary} />}
                  title="No shared spaces yet"
                  hint="Spaces you share will appear here"
                />
              ) : (
                sharedSpaces.map((space) => <SpaceCard key={space.id} space={space} />)
              )}
            </View>
          </>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
  },
  hero: {
    marginBottom: spacing.lg,
  },
  heroTitle: {
    fontSize: fontSize.heading,
    fontWeight: "700",
    color: colors.text,
  },
  sharedSection: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
});
