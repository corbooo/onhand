import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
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
import { spacing } from "@/theme/tokens";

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
        contentContainerStyle={styles.content}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[sharedStyles.sectionLabel, styles.sectionLabel]}>Account</Text>

        <View onLayout={handleHeaderLayout}>
          <PageHeader
            title="Settings"
            icon={<SettingsIcon width={30} height={30} color={colors.text} />}
          />

          <View style={sharedStyles.divider} />
        </View>

        {loading ? (
          <LoadingIndicator />
        ) : (
          <View style={[sharedStyles.card, styles.card]}>
            <View style={[sharedStyles.row, styles.accountRow]}>
              <View style={styles.accountIcon}>
                <AccountIcon width={26} height={26} color={colors.secondary} />
              </View>

              <View style={styles.accountInfo}>
                <Text style={sharedStyles.cardTitle}>
                  {session ? "Personal account" : "Not signed in"}
                </Text>
                <Text style={sharedStyles.subtitle}>
                  {session
                    ? (session.user.email ?? "Signed in")
                    : "Sign in to access your workspace"}
                </Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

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
                <Pressable style={[sharedStyles.rowBetween, styles.action]}>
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

          <Text style={styles.description}>
            Your lists, inventories, and everyday essentials - together in one connected workspace.
            Onhand is built to help you spend less time organizing the little things.
          </Text>

          <View style={styles.cardDivider} />

          {features.map(({ Icon, color, title, description }) => (
            <View key={title} style={styles.featureRow}>
              <Icon width={26} height={26} color={color} />
              <View style={styles.featureInfo}>
                <Text style={sharedStyles.itemTitle}>{title}</Text>
                <Text style={[sharedStyles.subtitle, styles.featureDescription]}>
                  {description}
                </Text>
              </View>
            </View>
          ))}

          <View style={styles.cardDivider} />

          <View style={sharedStyles.rowBetween}>
            <Text style={sharedStyles.itemTitle}>Release</Text>
            <Text style={sharedStyles.subtitle}>Development</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <CMLogo width={44} height={44} />
          <Text style={styles.copyright}>Designed and developed by Corbin Moseman</Text>
          <Text style={styles.copyright}>© {new Date().getFullYear()} Corbin Moseman</Text>
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: 12,
    paddingBottom: 104,
  },
  sectionLabel: {
    marginTop: spacing.md,
  },
  card: {
    gap: 16,
  },
  accountRow: {
    gap: 14,
  },
  accountIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.borderCool,
    alignItems: "center",
    justifyContent: "center",
  },
  accountInfo: {
    flex: 1,
    gap: 6,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  action: {
    minHeight: 44,
  },
  brand: {
    width: "100%",
    maxWidth: 220,
    alignSelf: "center",
    alignItems: "center",
    gap: 8,
  },
  tagline: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  description: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  featureInfo: {
    flex: 1,
    gap: 4,
  },
  featureDescription: {
    lineHeight: 20,
  },
  footer: {
    marginTop: "auto",
    paddingTop: 24,
    alignItems: "center",
    gap: 8,
  },
  copyright: {
    fontSize: 11,
    color: colors.muted,
    textAlign: "center",
  },
});
