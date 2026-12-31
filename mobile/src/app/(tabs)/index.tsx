import LoadError from "@/components/ui/LoadError";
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
import { usePinnedResources } from "@/context/PinnedResourcesContext";
import { useRecentResources } from "@/features/spaces/hooks/useRecentResources";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function HomeScreen() {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const router = useRouter();
  const { spaces, loading, refreshing, error, refreshError, userId, refresh } = useSpaces();
  const { handleScroll, handleHeaderLayout, collapseProgress } = useCollapsibleTopBar();

  const personalSpace = spaces.find((space) => space.is_personal);
  const {
    resources,
    loading: resourcesLoading,
    refreshing: resourcesRefreshing,
    error: resourcesError,
    refresh: refreshRecent,
    refreshError: resourcesRefreshError,
  } = useRecentResources();
  const pins = usePinnedResources();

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
                error: error ?? resourcesError ?? pins.error,
                editingDisabled: !!(error || refreshError || resourcesRefreshError),
                ready: !loading && !resourcesLoading && !pins.loading,
              }
            : undefined
        }
        collapseProgress={collapseProgress}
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
            <OnHandWordmark width="100%" height={94} />
          </View>
          <Text style={styles.caption}>
            Life, <Text style={{ color: colors.primary }}>within reach.</Text>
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
          <LoadError error={error} retry={refresh} />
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
                      <SpacesIcon width={32} height={32} color={colors.secondary} />
                      <Text style={[sharedStyles.itemTitle, { flex: 1, minWidth: 0 }]} numberOfLines={2}>
                        All spaces
                      </Text>
                      <ForwardIcon width={16} height={16} color={colors.muted} />
                    </Pressable>
                  </Link>
                </View>
              </View>
            </View>

            {pins.message && <Text style={sharedStyles.errorText}>{pins.message}</Text>}

            {pins.resources.length > 0 && (
              <View style={sharedStyles.pageSection}>
                <SectionHeading title="Pinned" />

                {pins.resources.map((resource) => (
                  <ResourceCard
                    key={`${resource.type}:${resource.id}`}
                    resource={resource}
                    spaceName={spaces.find((space) => space.id === resource.space_id)?.name}
                  />
                ))}
              </View>
            )}

            {personalSpace && (
              <View style={sharedStyles.pageSection}>
                <SectionHeading title="Recently Updated" />

                {resourcesLoading ? (
                  <LoadingIndicator />
                ) : resourcesError ? (
                  <LoadError error={resourcesError} retry={refreshRecent} />
                ) : visibleRecent.length === 0 && pins.resources.length > 0 ? (
                  <Text style={sharedStyles.caption}>No other recently updated resources.</Text>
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
                    />
                  ))
                )}
              </View>
            )}
          </>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    header: { alignItems: "center", marginBottom: spacing.lg, gap: spacing.xs },
    caption: { ...sharedStyles.itemTitle, color: colors.muted, fontSize: 17 },
    brand: { width: "90%", maxWidth: 280 },
    account: { ...sharedStyles.roundIconTarget, ...sharedStyles.outline, backgroundColor: colors.surface },
    workspaceGrid: { flexDirection: "row", alignItems: "stretch", gap: spacing.sm },
    workspaceColumn: { flex: 1, minWidth: 0 },
    allSpaces: { borderColor: colors.border, minHeight: 84 },
  }),
);
