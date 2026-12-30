import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { Link } from "expo-router";

import { AccountIcon, LogoutIcon, SettingsIcon, RestoreIcon } from "@/icons";
import CMLogo from "@/assets/images/CM_Logo.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import PageHeader from "@/components/ui/PageHeader";

import { useAuth } from "@/context/AuthContext";
import { usePreferences, RESOURCE_LAYOUTS, ITEM_DENSITIES, MODES, TEXT_SIZES, HOLD_TIMES } from "@/context/PreferencesContext";
import { supabase } from "@/lib/supabase";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { itemRowDensity, radius, layout, spacing } from "@/theme/tokens";

function Choices<T extends string>({
  title,
  options,
  value,
  onSelect,
}: {
  title: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onSelect: (value: T) => void;
}) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();
  return (
    <View style={sharedStyles.section}>
      <Text style={sharedStyles.itemTitle}>{title}</Text>
      <View style={styles.choices}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable key={option.value} onPress={() => onSelect(option.value)} style={[styles.choice, selected && styles.selected]}>
              <Text style={[styles.choiceText, selected && styles.selectedText]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
export default function SettingsScreen() {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { session, loading } = useAuth();
  const { handleScroll, handleHeaderLayout, collapseProgress } = useCollapsibleTopBar();

  const appVersion = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "Unknown";
  const buildVersion = Application.nativeBuildVersion;

  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const prefs = usePreferences();
  const [resetOpen, setResetOpen] = useState(false);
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
      <CollapsibleTopBar title="Settings" icon={<SettingsIcon width={26} height={26} color={colors.text} />} collapseProgress={collapseProgress} />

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

      <MessageDialog
        visible={resetOpen}
        title="Restore defaults?"
        message="Reset appearance, spacing, drag timing and all custom resource colors on this device? Your items and pins will stay unchanged."
        confirmLabel="Reset"
        onConfirm={() => {
          prefs.reset();
          setResetOpen(false);
        }}
        onClose={() => setResetOpen(false)}
      />
      <Animated.ScrollView
        contentContainerStyle={[sharedStyles.scrollContent, styles.content]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View onLayout={handleHeaderLayout}>
          <PageHeader title="Settings" icon={<SettingsIcon width={30} height={30} color={colors.text} />} />
        </View>

        <Text style={sharedStyles.sectionLabel}>Account</Text>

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

        <Text style={sharedStyles.sectionLabel}>Appearance</Text>
        <View style={[sharedStyles.card, styles.card]}>
          <Choices title="Theme" options={MODES} value={prefs.mode} onSelect={(value) => prefs.update("mode", value)} />
          <Choices
            title="Resource layout"
            options={RESOURCE_LAYOUTS}
            value={prefs.resourceLayout}
            onSelect={(value) => prefs.update("resourceLayout", value)}
          />
          <Text style={sharedStyles.caption}>Use a resource’s three-dot menu to change its color on this device.</Text>
        </View>
        <Text style={sharedStyles.sectionLabel}>Lists and inventories</Text>
        <View style={[sharedStyles.card, styles.card]}>
          <Choices title="Item text" options={TEXT_SIZES} value={prefs.textSize} onSelect={(value) => prefs.update("textSize", value)} />
          <Choices title="Item spacing" options={ITEM_DENSITIES} value={prefs.itemDensity} onSelect={(value) => prefs.update("itemDensity", value)} />
          <View style={[styles.preview, itemRowDensity[prefs.itemDensity]]}>
            <Text style={[sharedStyles.itemTitle, { fontSize: prefs.itemSize }]}>Milk</Text>
            <Text style={[sharedStyles.itemQuantity, { fontSize: prefs.itemSize }]}>2 L</Text>
          </View>
          <Choices title="Hold to reorder" options={HOLD_TIMES} value={prefs.holdTime} onSelect={(value) => prefs.update("holdTime", value)} />
        </View>
        <Pressable style={[sharedStyles.rowSmall, sharedStyles.button]} onPress={() => setResetOpen(true)}>
          <RestoreIcon width={20} height={20} color={colors.secondary} />
          <Text style={sharedStyles.actionText}>Restore defaults</Text>
        </Pressable>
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

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    content: { flexGrow: 1, gap: spacing.md },

    card: { gap: spacing.md },
    accountIcon: { ...sharedStyles.roundIconTarget, ...sharedStyles.outline, borderColor: colors.borderCool },
    action: { minHeight: layout.touchTarget },
    choices: { ...sharedStyles.row, flexWrap: "wrap", gap: spacing.xs, alignItems: "stretch" },
    choice: { ...sharedStyles.center, ...sharedStyles.outline, flexGrow: 1, flexBasis: 80, borderRadius: radius.sm, padding: 6, minHeight: 44 },
    choiceText: { color: colors.muted, fontSize: 14, fontWeight: "600", textAlign: "center" },
    selected: { backgroundColor: colors.spaceSurface, borderColor: colors.secondary },
    selectedText: { color: colors.secondary },
    preview: { ...sharedStyles.rowBetween, backgroundColor: colors.background, borderRadius: radius.sm, paddingHorizontal: spacing.md },
    footer: { marginTop: "auto", paddingTop: spacing.lg, alignItems: "center", gap: spacing.sm },
  }),
);
