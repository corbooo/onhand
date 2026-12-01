import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { Link } from "expo-router";

import AccountIcon from "@/assets/icons/account.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import ListIcon from "@/assets/icons/list.svg";
import LogoutIcon from "@/assets/icons/logout.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import CMLogo from "@/assets/images/CM_Logo.svg";
import OnHandWordmark from "@/assets/images/wordmark.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import PageHeader from "@/components/ui/PageHeader";

import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, spacing } from "@/theme/tokens";

const features = [
  {
    Icon: ListIcon,
    color: colors.primary,
    title: "Plan with purpose",
    description: "Create lists for whatever life has in store.",
  },
  {
    Icon: InventoryIcon,
    color: colors.inventory,
    title: "Know what you have",
    description: "Organize collections, track quantities, and know when stock runs low.",
  },
  {
    Icon: SharedIcon,
    color: colors.secondary,
    title: "Stay connected",
    description: "Shared Spaces and collaborative organization are planned for the future.",
  },
];

export default function SettingsScreen() {
  const { session, loading } = useAuth();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const appVersion =
    Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "Unknown";
  const buildVersion = Application.nativeBuildVersion;

  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);
    setSignOutError(null);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      setSignOutOpen(false);
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not sign out");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={[sharedStyles.screen, sharedStyles.topLevelScreen]}>
      <CollapsibleTopBar
        title="Settings"
        icon={<SettingsIcon width={26} height={26} color={colors.text} />}
        animatedStyle={compactHeaderStyle}
      />

      <MessageDialog
        visible={signOutOpen}
        title="Sign out?"
        message="Your lists and inventories will remain saved."
        confirmLabel="Sign out"
        destructive
        busy={signingOut}
        error={signOutError}
        onConfirm={handleSignOut}
        onClose={() => {
          setSignOutOpen(false);
          setSignOutError(null);
        }}
      />

      <Animated.ScrollView
        contentContainerStyle={[sharedStyles.scrollContent, styles.content]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View onLayout={handleHeaderLayout}>
          <PageHeader
            title="Settings"
            icon={<SettingsIcon width={30} height={30} color={colors.text} />}
          />

          <View style={sharedStyles.divider} />
        </View>

        <Text style={[sharedStyles.sectionLabel, styles.sectionLabel]}>Account</Text>

        {loading ? (
          <LoadingIndicator />
        ) : (
          <View style={[sharedStyles.card, styles.card]}>
            <View style={[sharedStyles.row, styles.accountRow]}>
              <View style={styles.accountIcon}>
                <AccountIcon width={26} height={26} color={colors.secondary} />
              </View>

              <View style={sharedStyles.itemDetails}>
                <Text style={sharedStyles.itemTitle}>
                  {session ? "Personal account" : "Not signed in"}
                </Text>
                <Text style={sharedStyles.subtitle}>
                  {session
                    ? (session.user.email ?? "Signed in")
                    : "Sign in to access your workspace"}
                </Text>
              </View>
            </View>

            <View style={sharedStyles.separator} />

            {session ? (
              <Pressable
                style={[sharedStyles.rowBetween, styles.action]}
                disabled={signingOut}
                onPress={() => {
                  setSignOutError(null);
                  setSignOutOpen(true);
                }}
              >
                <Text style={sharedStyles.dangerText}>Sign out</Text>
                <LogoutIcon width={20} height={20} color={colors.danger} />
              </Pressable>
            ) : (
              <Link href="/sign-in" push asChild>
                <Pressable style={StyleSheet.flatten([sharedStyles.rowBetween, styles.action])}>
                  <Text style={sharedStyles.actionText}>Sign in or create account</Text>
                </Pressable>
              </Link>
            )}
          </View>
        )}

        <Text style={[sharedStyles.sectionLabel, styles.sectionLabel]}>About onhand</Text>

        <View style={[sharedStyles.card, styles.card]}>
          <View style={styles.brand}>
            <OnHandWordmark width="100%" height={64} />
            <Text style={styles.tagline}>Everything in its place.</Text>
          </View>

          <Text style={sharedStyles.paragraph}>
            Your lists, inventories, and everyday essentials - together in one connected workspace.
            Onhand is built to help you spend less time organizing the little things.
          </Text>

          <View style={sharedStyles.separator} />

          {features.map(({ Icon, color, title, description }) => (
            <View key={title} style={styles.featureRow}>
              <Icon width={26} height={26} color={color} />
              <View style={sharedStyles.itemDetails}>
                <Text style={sharedStyles.itemTitle}>{title}</Text>
                <Text style={sharedStyles.paragraph}>{description}</Text>
              </View>
            </View>
          ))}

          <View style={sharedStyles.separator} />

          <View style={sharedStyles.rowBetween}>
            <Text style={sharedStyles.itemTitle}>Release</Text>
            <Text style={sharedStyles.subtitle}>Development</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <CMLogo width={44} height={44} />

          <Text style={[sharedStyles.caption, styles.copyright]}>
            Designed and developed by Corbin Moseman
          </Text>

          <Text style={sharedStyles.caption}>
            Version {appVersion}
            {buildVersion && ` · Build ${buildVersion}`}
          </Text>

          <Text style={[sharedStyles.caption, styles.copyright]}>
            © {new Date().getFullYear()} Corbin Moseman
          </Text>
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: spacing.md,
  },
  sectionLabel: {
    marginTop: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  accountRow: {
    gap: spacing.md,
  },
  accountIcon: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    borderWidth: 1,
    borderColor: colors.borderCool,
    alignItems: "center",
    justifyContent: "center",
  },
  action: {
    minHeight: layout.touchTarget,
  },
  brand: {
    width: "100%",
    maxWidth: 220,
    alignSelf: "center",
    alignItems: "center",
    gap: spacing.sm,
  },
  tagline: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: "600",
    textAlign: "center",
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  footer: {
    marginTop: "auto",
    paddingTop: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
  },
  copyright: {
    textAlign: "center",
  },
});
