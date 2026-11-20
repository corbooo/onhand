import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link } from "expo-router";

import PersonalIcon from "@/assets/icons/personal_space.svg";
import SettingsIcon from "@/assets/icons/settings.svg";

import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";

import { useAuth } from "@/context/AuthContext";

import { supabase } from "@/lib/supabase";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SettingsScreen() {
  const { session, loading } = useAuth();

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
    <SafeAreaView style={sharedStyles.screen}>
      <View style={sharedStyles.rowBetween}>
        <Text style={sharedStyles.title}>Settings</Text>

        <SettingsIcon width={30} height={30} color={colors.text} />
      </View>

      <Text style={styles.heroTitle}>Make onhand yours.</Text>

      <View style={sharedStyles.divider} />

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

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionLabel}>Account</Text>

        {loading ? (
          <LoadingIndicator />
        ) : (
          <View style={[sharedStyles.card, styles.card]}>
            <View style={[sharedStyles.row, styles.accountRow]}>
              <View style={styles.accountIcon}>
                <PersonalIcon width={28} height={28} color={colors.secondary} />
              </View>

              <View style={styles.accountInfo}>
                <Text style={sharedStyles.cardTitle}>
                  {session ? "Personal account" : "Not signed in"}
                </Text>

                <Text style={sharedStyles.subtitle}>
                  {session?.user.email ?? "Sign in to access your workspace"}
                </Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

            {session ? (
              <Pressable
                style={styles.action}
                disabled={signingOut}
                onPress={() => {
                  setSignOutError(null);
                  setSignOutOpen(true);
                }}
              >
                <Text style={sharedStyles.dangerText}>Sign out</Text>
              </Pressable>
            ) : (
              <Link href="/sign-in" asChild>
                <Pressable style={styles.action}>
                  <Text style={sharedStyles.actionText}>Sign in or create account</Text>
                </Pressable>
              </Link>
            )}
          </View>
        )}

        <Text style={styles.sectionLabel}>About</Text>

        <View style={[sharedStyles.card, styles.card]}>
          <Text style={styles.brand}>onhand</Text>

          <Text style={sharedStyles.subtitle}>Everything in its place.</Text>

          <View style={styles.cardDivider} />

          <View style={sharedStyles.rowBetween}>
            <Text style={sharedStyles.itemTitle}>Release</Text>
            <Text style={sharedStyles.subtitle}>Development</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  heroTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
    marginVertical: 24,
  },
  content: {
    gap: 12,
    paddingBottom: 90,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.5,
    color: colors.muted,
    textTransform: "uppercase",
    marginTop: 12,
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
    justifyContent: "center",
  },
  brand: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.primary,
  },
});
