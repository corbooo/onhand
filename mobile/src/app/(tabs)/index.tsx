import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, useRouter } from "expo-router";

import { AccountIcon, ForwardIcon, HomeIcon, PersonalIcon, SpacesIcon } from "@/icons";
import OnHandWordmark from "@/assets/images/wordmark.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import ResourceCard from "@/features/spaces/components/ResourceCard";
import SpaceCard from "@/features/spaces/components/SpaceCard";
import SectionHeading from "@/components/ui/SectionHeading";

import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { usePinnedResources } from "@/features/spaces/hooks/usePinnedResources";
import { useRecentResources } from "@/features/spaces/hooks/useRecentResources";

import type { SpaceResource } from "@/types/resources";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function HomeScreen() {
  const router = useRouter();
  const { spaces, loading, refreshing, error, refreshError, userId } = useSpaces();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const personalSpace = spaces.find((space) => space.is_personal);
  const {
    resources,
    loading: resourcesLoading,
    refresh: refreshRecentResources,
    refreshing: resourcesRefreshing,
    error: resourcesError,
    refreshError: resourcesRefreshError,
  } = useRecentResources();
  const pins = usePinnedResources();

  async function togglePin(resource: SpaceResource) {
    await pins.togglePin(resource);
    refreshRecentResources();
  }

  const visibleRecent = resources.filter((resource) => !pins.isPinned(resource));

  return (
    <SafeAreaView style={[sharedStyles.screen, sharedStyles.topLevelScreen]}>
      <CollapsibleTopBar
        title="Home"
        icon={<HomeIcon width={26} height={26} color={colors.primary} />}
        connection={
          userId
            ? {
                refreshing: refreshing || resourcesRefreshing || pins.refreshing,
                refreshError: refreshError ?? resourcesRefreshError ?? pins.refreshError,
                ready: !loading && !resourcesLoading && !pins.loading && !error && !resourcesError && !pins.error,
              }
            : undefined
        }
        animatedStyle={compactHeaderStyle}
        trailing={
          <Link href={userId ? "/(tabs)/settings" : "/sign-in"} asChild>
            <Pressable style={styles.account}>
              <AccountIcon width={24} height={24} color={colors.text} />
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
            <View style={sharedStyles.pageSection}>
              <Text style={sharedStyles.sectionTitle}>Workspaces</Text>

              <View style={styles.workspaceGrid}>
                {personalSpace && (
                  <View style={styles.workspaceColumn}>
                    <SpaceCard space={personalSpace} featured />
                  </View>
                )}

                <View style={styles.workspaceColumn}>
                  <Link href="/(tabs)/spaces" asChild>
                    <Pressable style={StyleSheet.flatten([sharedStyles.card, sharedStyles.workspaceTile, styles.allSpaces])}>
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

            {pins.mutationError && <Text style={sharedStyles.errorText}>{pins.mutationError}</Text>}

            {pins.resources.length > 0 && (
              <View style={sharedStyles.pageSection}>
                <SectionHeading title="Pinned Resources" />

                {pins.resources.map((resource) => (
                  <ResourceCard
                    key={`${resource.type}:${resource.id}`}
                    resource={resource}
                    spaceName={spaces.find((space) => space.id === resource.space_id)?.name}
                    pinned={pins.isPinned(resource)}
                    disabled={pins.busy}
                    onTogglePin={() => void togglePin(resource)}
                  />
                ))}
              </View>
            )}

            {personalSpace && (
              <View style={sharedStyles.pageSection}>
                <SectionHeading title="Recent Resources" />

                {resourcesLoading ? (
                  <LoadingIndicator />
                ) : resourcesError ? (
                  <Text style={sharedStyles.caption}>{resourcesError}</Text>
                ) : visibleRecent.length === 0 ? (
                  <EmptyState
                    title="Nothing to show yet"
                    hint="Create a list or inventory in your space"
                    onPress={() => router.push({ pathname: "/spaces/[spaceId]", params: { spaceId: personalSpace.id } })}
                  />
                ) : (
                  visibleRecent.map((resource) => (
                    <ResourceCard
                      key={`${resource.type}:${resource.id}`}
                      resource={resource}
                      spaceName={spaces.find((space) => space.id === resource.space_id)?.name}
                      pinned={pins.isPinned(resource)}
                      disabled={pins.busy}
                      onTogglePin={() => void togglePin(resource)}
                    />
                  ))
                )}
              </View>
            )}

            <View style={styles.footer}>
              <Text style={sharedStyles.sectionTitle}>Make room for what matters.</Text>

              <Text style={styles.footerDescription}>Plan what you need. Organize what you have.</Text>

              {personalSpace && (
                <Link href={{ pathname: "/spaces/[spaceId]", params: { spaceId: personalSpace.id } }} style={sharedStyles.actionText}>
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
  header: { alignItems: "center", marginTop: spacing.lg, marginBottom: spacing.lg, gap: spacing.sm },
  brand: { width: "90%", maxWidth: 320 },
  tagline: { ...sharedStyles.sectionTitle, textAlign: "center" },
  accent: { color: colors.primary },
  account: { ...sharedStyles.roundIconTarget, ...sharedStyles.outline, backgroundColor: colors.surface },
  workspaceGrid: { flexDirection: "row", alignItems: "stretch", gap: spacing.sm },
  workspaceColumn: { flex: 1, minWidth: 0 },
  allSpaces: { borderColor: colors.border },
  tileDetails: { gap: spacing.xs },
  footer: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.lg },
  footerDescription: { ...sharedStyles.subtitle, textAlign: "center" },
});
