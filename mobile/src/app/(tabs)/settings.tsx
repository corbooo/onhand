import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { Link } from "expo-router";

import { AccountIcon, ForwardIcon, InventoryIcon, ListIcon, LogoutIcon, SettingsIcon, SharedIcon } from "@/icons";
import CMLogo from "@/assets/images/CM_Logo.svg";
import OnHandWordmark from "@/assets/images/wordmark.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import PageHeader from "@/components/ui/PageHeader";
import SelectionDialog from "@/components/dialogs/SelectionDialog";

import { useAuth } from "@/context/AuthContext";
import { usePreferences, RESOURCE_LAYOUTS, ITEM_DENSITIES } from "@/context/PreferencesContext";
import { supabase } from "@/lib/supabase";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, spacing } from "@/theme/tokens";

const features = [
  { Icon: ListIcon, color: colors.primary, title: "Plan with purpose", description: "Create lists for whatever life has in store." },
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
    description: "Share spaces, collaborate on lists, and keep inventories synchronized.",
  },
];

export default function SettingsScreen() {
  const { session, loading } = useAuth();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const appVersion = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "Unknown";
  const buildVersion = Application.nativeBuildVersion;

  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const { resourceLayout, itemDensity, setResourceLayout, setItemDensity } = usePreferences();

  const [displayPreference, setDisplayPreference] = useState<"layout" | "density" | null>(null);

  const selectingLayout = displayPreference === "layout";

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

  function selectPreference(id: string) {
    if (selectingLayout) {
      const option = RESOURCE_LAYOUTS.find((item) => item.value === id);

      if (option) setResourceLayout(option.value);
    } else {
      const option = ITEM_DENSITIES.find((item) => item.value === id);

      if (option) setItemDensity(option.value);
    }

    setDisplayPreference(null);
  }

  return (
    <SafeAreaView style={[sharedStyles.screen, sharedStyles.topLevelScreen]}>
      <CollapsibleTopBar title="Settings" icon={<SettingsIcon width={26} height={26} color={colors.text} />} animatedStyle={compactHeaderStyle} />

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

      <SelectionDialog
        visible={displayPreference !== null}
        title={selectingLayout ? "Resource layout" : "Item spacing"}
        options={(selectingLayout ? RESOURCE_LAYOUTS : ITEM_DENSITIES).map(({ value, label }) => ({ id: value, label }))}
        selectedId={selectingLayout ? resourceLayout : itemDensity}
        onSelect={selectPreference}
        onClose={() => setDisplayPreference(null)}
        closeLabel="Cancel"
      />

      <Animated.ScrollView
        contentContainerStyle={[sharedStyles.scrollContent, styles.content]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View onLayout={handleHeaderLayout}>
          <PageHeader title="Settings" icon={<SettingsIcon width={30} height={30} color={colors.text} />} />

          <View style={sharedStyles.divider} />
        </View>

        <Text style={[sharedStyles.sectionLabel, styles.sectionLabel]}>Account</Text>

        {loading ? (
          <LoadingIndicator />
        ) : (
          <View style={[sharedStyles.card, styles.card]}>
            <View style={sharedStyles.rowMedium}>
              <View style={styles.accountIcon}>
                <AccountIcon width={26} height={26} color={colors.secondary} />
              </View>

              <View style={sharedStyles.itemDetails}>
                <Text style={sharedStyles.itemTitle}>{session ? "Personal account" : "Not signed in"}</Text>
                <Text style={sharedStyles.subtitle}>{session ? (session.user.email ?? "Signed in") : "Sign in to access your workspace"}</Text>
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

        <Text style={[sharedStyles.sectionLabel, styles.sectionLabel]}>Display</Text>

        <View style={[sharedStyles.card, styles.card]}>
          <Pressable style={[sharedStyles.rowBetween, styles.action]} onPress={() => setDisplayPreference("layout")}>
            <View style={sharedStyles.itemDetails}>
              <Text style={sharedStyles.itemTitle}>Resource layout</Text>

              <Text style={sharedStyles.caption}>{RESOURCE_LAYOUTS.find((item) => item.value === resourceLayout)?.label}</Text>
            </View>

            <ForwardIcon width={18} height={18} color={colors.muted} />
          </Pressable>

          <View style={sharedStyles.separator} />

          <Pressable style={[sharedStyles.rowBetween, styles.action]} onPress={() => setDisplayPreference("density")}>
            <View style={sharedStyles.itemDetails}>
              <Text style={sharedStyles.itemTitle}>Item spacing</Text>

              <Text style={sharedStyles.caption}>{ITEM_DENSITIES.find((item) => item.value === itemDensity)?.label}</Text>
            </View>

            <ForwardIcon width={18} height={18} color={colors.muted} />
          </Pressable>
        </View>

        <Text style={[sharedStyles.sectionLabel, styles.sectionLabel]}>About onhand</Text>

        <View style={[sharedStyles.card, styles.card]}>
          <View style={styles.brand}>
            <OnHandWordmark width="100%" height={64} />
            <Text style={styles.tagline}>Everything in its place.</Text>
          </View>

          <Text style={sharedStyles.paragraph}>
            Your lists, inventories, and everyday essentials - together in one connected workspace. Onhand is built to help you spend less time
            organizing the little things.
          </Text>

          <View style={sharedStyles.separator} />

          {features.map(({ Icon, color, title, description }) => (
            <View key={title} style={sharedStyles.rowMedium}>
              <Icon width={26} height={26} color={color} />
              <View style={sharedStyles.itemDetails}>
                <Text style={sharedStyles.itemTitle}>{title}</Text>
                <Text style={sharedStyles.paragraph}>{description}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <CMLogo width={44} height={44} />

          <Text style={[sharedStyles.caption, sharedStyles.centeredText]}>Designed and developed by Corbin Moseman</Text>

          <Text style={sharedStyles.caption}>
            Version {appVersion}
            {buildVersion && ` · Build ${buildVersion}`}
          </Text>

          <Text style={[sharedStyles.caption, sharedStyles.centeredText]}>© {new Date().getFullYear()} Corbin Moseman</Text>
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: spacing.md },
  sectionLabel: { marginTop: spacing.md },
  card: { gap: spacing.md },
  accountIcon: { ...sharedStyles.roundIconTarget, ...sharedStyles.outline, borderColor: colors.borderCool },
  action: { minHeight: layout.touchTarget },
  brand: { width: "100%", maxWidth: 220, alignSelf: "center", alignItems: "center", gap: spacing.sm },
  tagline: { color: colors.text, fontSize: fontSize.body, fontWeight: "600", textAlign: "center" },
  footer: { marginTop: "auto", paddingTop: spacing.lg, alignItems: "center", gap: spacing.sm },
});
