import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link } from "expo-router";

import { useAuth } from "@/context/AuthContext";

import MessageDialog from "@/components/MessageDialog";

import { supabase } from "@/lib/supabase";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SettingsScreen() {
  const { session, loading } = useAuth();
  const [signOutError, setSignOutError] = useState<string | null>(null);

  async function handleSignOut() {
    setSignOutError(null);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not sign out");
    }
  }

  return (
    <View style={sharedStyles.screen}>
      <Text style={sharedStyles.title}>Settings</Text>

      <MessageDialog
        visible={signOutError !== null}
        title="Sign out failed"
        message={signOutError ?? ""}
        onClose={() => setSignOutError(null)}
      />

      {loading ? (
        <Text style={{ color: colors.muted, marginTop: 24 }}>
          Checking Account...
        </Text>
      )
      : session ? (
        <>
          <Text style={{ color: colors.text, marginTop: 24 }}>
            Signed in as {session.user.email}
          </Text>

          <Pressable onPress={handleSignOut}>
            <Text style={{ color: colors.primary, marginTop: 20 }}>
              Sign out
            </Text>
          </Pressable>
        </>
      ) : (
        <Link href="/sign-in" style={{ color: colors.primary, marginTop: 24 }}>
          Sign in or create account
        </Link>
      )}
    </View>
  );
}