import { Link } from "expo-router";
import { Alert, Pressable, Text, View } from "react-native";

import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

async function handleTestApi() {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    Alert.alert("Not signed in");
    return;
  }

  try {
    const response = await fetch(
      `${process.env.EXPO_PUBLIC_API_URL}/me`,
      {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      }
    );

    if (!response.ok) {
      Alert.alert("API error", `Status: ${response.status}`);
      return;
    }

    const data = await response.json();
    Alert.alert("Verified user ID", data.user_id);
  } catch {
    Alert.alert("Connection error", "Could not reach FastAPI.");
  }
}

export default function SettingsScreen() {
  const { session, loading } = useAuth();

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      Alert.alert("Sign out failed", error.message);
    }
  }

  return (
    <View style={sharedStyles.screen}>
      <Text style={sharedStyles.title}>Settings</Text>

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

          <Pressable onPress={handleTestApi}>
            <Text style={{ color: colors.secondary, marginTop: 20 }}>
              Test API authentication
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