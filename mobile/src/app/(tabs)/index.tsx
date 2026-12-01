import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, useRouter } from "expo-router";

import AccountIcon from "@/assets/icons/account.svg";
import ForwardIcon from "@/assets/icons/forward.svg";
import HomeIcon from "@/assets/icons/home.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";
import OnHandWordmark from "@/assets/images/wordmark.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import ResourceCard from "@/components/spaces/ResourceCard";
import SpaceCard from "@/components/spaces/SpaceCard";

import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { useRecentResources } from "@/features/spaces/hooks/useRecentResources";

import { useAuth } from "@/context/AuthContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, spacing } from "@/theme/tokens";

export default function HomeScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { spaces, loading, refreshing, error, refreshError, userId } = useSpaces();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const personalSpace = spaces.find((space) => space.is_personal);
  const {
    resources,
    loading: resourcesLoading,
    refreshing: resourcesRefreshing,
    error: resourcesError,
    refreshError: resourcesRefreshError,
  } = useRecentResources();

  const previewResources = resources;

  return (
    <SafeAreaView style={[sharedStyles.screen, sharedStyles.topLevelScreen]}>
      <CollapsibleTopBar
        title="Home"
        icon={<HomeIcon width={26} height={26} color={colors.primary} />}
        connection={
          userId
            ? {
                refreshing: refreshing || resourcesRefreshing,
                refreshError: refreshError ?? resourcesRefreshError,
                ready: !loading && !resourcesLoading && !error && !resourcesError,
              }
            : undefined
        }
        animatedStyle={compactHeaderStyle}
        trailing={
          <Link href="/(tabs)/settings" asChild>
            <Pressable style={styles.account}>
              <View style={styles.accountIcon}>
                <AccountIcon width={30} height={30} color={colors.text} />
              </View>

              <Text style={sharedStyles.caption} numberOfLines={1}>
                {session?.user.email ?? "Account"}
              </Text>
            </Pressable>
          </Link>
        }
      />

      <Animated.ScrollView
        contentContainerStyle={sharedStyles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header} onLayout={handleHeaderLayout}>
          <View style={styles.brand}>
            <OnHandWordmark width="100%" height={112} />
          </View>

          <Text style={styles.tagline}>
            Life, <Text style={styles.accent}>within reach.</Text>
          </Text>
        </View>

        {loading ? (
          <LoadingIndicator />
        ) : !userId ? (
          <EmptyState
            icon={<PersonalIcon width={48} height={48} color={colors.secondary} />}
            title="Welcome to onhand"
            hint="Sign in or create an account"
            onPress={() => router.push("/sign-in")}
          />
        ) : error ? (
          <Text style={sharedStyles.errorText}>{error}</Text>
        ) : (
          <>
            <View style={styles.section}>
              <Text style={sharedStyles.sectionTitle}>Workspaces</Text>

              <View style={styles.workspaceGrid}>
                {personalSpace && (
                  <View style={styles.workspaceColumn}>
                    <SpaceCard space={personalSpace} featured />
                  </View>
                )}

                <View style={styles.workspaceColumn}>
                  <Link href="/(tabs)/spaces" asChild>
                    <Pressable
                      style={StyleSheet.flatten([
                        sharedStyles.card,
                        sharedStyles.workspaceTile,
                        styles.allSpaces,
                      ])}
                    >
                      <View style={sharedStyles.rowBetween}>
                        <SpacesIcon width={32} height={32} color={colors.secondary} />
                        <ForwardIcon width={16} height={16} color={colors.muted} />
                      </View>

                      <View style={styles.tileDetails}>
                        <Text style={sharedStyles.sectionTitle}>All spaces</Text>
                        <Text style={sharedStyles.caption}>Explore spaces</Text>
                      </View>
                    </Pressable>
                  </Link>
                </View>
              </View>
            </View>

            {personalSpace && (
              <View style={styles.section}>
                <View style={sharedStyles.rowBetween}>
                  <Text style={sharedStyles.sectionTitle}>Quick access</Text>

                  <Link href="/(tabs)/spaces" style={sharedStyles.actionText}>
                    View all
                  </Link>
                </View>

                {resourcesLoading ? (
                  <LoadingIndicator />
                ) : resourcesError ? (
                  <Text style={sharedStyles.caption}>{resourcesError}</Text>
                ) : previewResources.length === 0 ? (
                  <EmptyState
                    title="Nothing to show yet"
                    hint="Create a list or inventory in your space"
                    onPress={() =>
                      router.push({
                        pathname: "/spaces/[spaceId]",
                        params: { spaceId: personalSpace.id },
                      })
                    }
                  />
                ) : (
                  previewResources.map((resource) => (
                    <ResourceCard
                      key={`${resource.type}:${resource.id}`}
                      resource={resource}
                      spaceName={spaces.find((space) => space.id === resource.space_id)?.name}
                    />
                  ))
                )}
              </View>
            )}

            <View style={styles.footer}>
              <Text style={sharedStyles.sectionTitle}>Make room for what matters.</Text>

              <Text style={styles.footerDescription}>
                Plan what you need. Organize what you have.
              </Text>

              {personalSpace && (
                <Link
                  href={{
                    pathname: "/spaces/[spaceId]",
                    params: { spaceId: personalSpace.id },
                  }}
                  style={sharedStyles.actionText}
                >
                  Start Organizing
                </Link>
              )}
            </View>
          </>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  brand: {
    width: "90%",
    maxWidth: 320,
  },
  tagline: {
    fontSize: fontSize.heading,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
  },
  accent: {
    color: colors.primary,
  },
  account: {
    maxWidth: 112,
    alignItems: "center",
    gap: spacing.xs,
  },
  accountIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  workspaceGrid: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.sm,
  },
  workspaceColumn: {
    flex: 1,
    minWidth: 0,
  },
  allSpaces: {
    borderColor: colors.border,
  },
  tileDetails: {
    gap: spacing.xs,
  },
  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  footerDescription: {
    ...sharedStyles.subtitle,
    textAlign: "center",
  },
});
