import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import MessageDialog from "@/components/MessageDialog";

import { supabase } from "@/lib/supabase";

import { colors } from "@/theme/colors";

export default function SignInScreen() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);

  async function handleSubmit() {
    if (!email.trim() || !password) {
      showMessage("Missing information", "Enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = isSignUp
        ? await supabase.auth.signUp({
            email: email.trim(),
            password,
          })
        : await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

      if (error) {
        showMessage("Authentication error", error.message);
        return;
      }

      if (isSignUp && !data.session) {
        showMessage("Check your email", "Confirm your email to finish signing up.");
      } else {
        showMessage("Success", "You're signed in!");
      }
    } catch {
      showMessage("Connection error", "Unable to reach the authentication service.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    const redirectTo = Linking.createURL("auth/callback", {
      scheme: "onhand",
    });

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data.url) throw new Error("Missing Google sign-in URL");

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type !== "success") return;

      const code = new URL(result.url).searchParams.get("code");
      if (!code) throw new Error("Missing auythorization code");

      const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code);

      if (sessionError) throw sessionError;
    } catch (error) {
      showMessage(
        "Google sign-in failed",
        error instanceof Error ? error.message : "Unknown error",
      );
    } finally {
      setLoading(false);
    }
  }

  function showMessage(title: string, message: string) {
    setMessage({ title, message });
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: "Account" }} />

      <Text style={styles.title}>{isSignUp ? "Create an account" : "Welcome back."}</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={colors.muted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={colors.muted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <MessageDialog
        visible={message !== null}
        title={message?.title ?? ""}
        message={message?.message ?? ""}
        onClose={() => setMessage(null)}
      />

      <Pressable
        style={[styles.button, loading && { opacity: 0.6 }]}
        onPress={handleSubmit}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Please wait..." : isSignUp ? "Sign up" : "Sign in"}
        </Text>
      </Pressable>

      <Pressable style={styles.googleButton} onPress={handleGoogleSignIn} disabled={loading}>
        <Text style={styles.googleButtonText}>Continue with Google</Text>
      </Pressable>

      <Pressable onPress={() => setIsSignUp(!isSignUp)}>
        <Text style={styles.switchText}>
          {isSignUp ? "Already have an account? Sign in" : "Don't have an account? Sign up"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    gap: 16,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 12,
  },
  input: {
    padding: 14,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    color: colors.text,
  },
  button: {
    padding: 16,
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 10,
  },
  buttonText: {
    color: colors.onPrimary,
    fontWeight: "700",
  },
  switchText: {
    color: colors.secondary,
    textAlign: "center",
  },
  googleButton: {
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  googleButtonText: {
    color: colors.text,
    fontWeight: "600",
  },
});
