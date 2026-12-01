import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, useRouter } from "expo-router";

import AccountIcon from "@/assets/icons/account.svg";
import HomeIcon from "@/assets/icons/home.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import OnHandWordmark from "@/assets/images/wordmark.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import SpaceCard from "@/components/spaces/SpaceCard";

import { useSpaces } from "@/features/spaces/hooks/useSpaces";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, spacing } from "@/theme/tokens";

export default function HomeScreen() {
  const router = useRouter();
  const {
    spaces,
    loading,
    refreshing,
    error,
    refreshError,
    userId,
  } = useSpaces();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const previewSpaces = spaces.slice(0, 4);

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <CollapsibleTopBar
        title="Home"
        icon={<HomeIcon width={26} height={26} color={colors.primary} />}
        connection={
          userId
            ? {
              refreshing,
              refreshError,
              ready: !loading && !error,
              }
            : undefined
        }
        animatedStyle={compactHeaderStyle}
        trailing={
          <Link href="/(tabs)/settings" asChild>
            <Pressable style={styles.account}>
              <AccountIcon width={26} height={26} color={colors.text} />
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
        <View onLayout={handleHeaderLayout}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <OnHandWordmark width="100%" height={112} />
            </View>
          </View>

          <View style={styles.hero}>
            <Text style={[sharedStyles.title, styles.heroTitle]}>
              Life, <Text style={styles.accent}>within reach.</Text>
            </Text>

            <Text style={[sharedStyles.subtitle, { textAlign: "center" }]}>
              Everything in one place.
            </Text>
          </View>

          <View style={sharedStyles.divider} />
        </View>

        <View style={[sharedStyles.rowBetween, styles.sectionHeader]}>
          <Text style={sharedStyles.sectionTitle}>Your spaces</Text>

          <Link href="/(tabs)/spaces" style={styles.viewAll}>
            View all
          </Link>
        </View>

        {loading ? (
          <LoadingIndicator />
        ) : error ? (
          <Text style={sharedStyles.subtitle}>{error}</Text>
        ) : !userId ? (
          <EmptyState
            icon={<PersonalIcon width={48} height={48} color={colors.secondary} />}
            title="You're not signed in"
            hint="Sign in or create an account"
            onPress={() => router.push("/sign-in")}
          />
        ) : previewSpaces.length === 0 ? (
          <EmptyState
            icon={<PersonalIcon width={48} height={48} color={colors.secondary} />}
            title="No spaces available"
            hint="View your spaces"
            onPress={() => router.push("/(tabs)/spaces")}
          />
        ) : (
          <View style={styles.spaces}>
            {previewSpaces.map((space) => (
              <SpaceCard key={space.id} space={space} />
            ))}
          </View>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
  },
  brand: {
    width: "95%",
    maxWidth: 340,
  },
  account: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    alignItems: "center",
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  heroTitle: {
    textAlign: "center",
  },
  accent: {
    color: colors.primary,
  },
  sectionHeader: {
    marginBottom: spacing.md,
  },
  viewAll: {
    color: colors.secondary,
    fontWeight: "500",
  },
  spaces: {
    gap: spacing.md,
  },
});
