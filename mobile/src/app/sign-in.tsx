import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import BackIcon from "@/assets/icons/back.svg";
import GoogleIcon from "@/assets/images/google.svg";
import OnHandWordmark from "@/assets/images/wordmark.svg";

import MessageDialog from "@/components/dialogs/MessageDialog";

import { supabase } from "@/lib/supabase";
import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SignInScreen() {
  const router = useRouter();

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ title: string; message: string } | null>(null);

  function returnToPreviousScreen() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  function showMessage(title: string, message: string) {
    setMessage({ title, message });
  }

  async function handleSubmit() {
    if (loading) return;

    if (!email.trim() || !password) {
      showMessage("Missing information", "Enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = isSignUp
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });

      if (error) {
        showMessage("Authentication error", error.message);
        return;
      }

      if (data.session) {
        returnToPreviousScreen();
      } else if (isSignUp) {
        showMessage("Check your email", "Confirm your email to finish signing up.");
      } else {
        showMessage("Sign-in incomplete", "No session was created. Please try again.");
      }
    } catch {
      showMessage("Connection error", "Unable to reach the authentication service.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (loading) return;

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
      if (!code) throw new Error("Missing authorization code");

      const { data: sessionData, error: sessionError } =
        await supabase.auth.exchangeCodeForSession(code);

      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error("No session was created");

      returnToPreviousScreen();
    } catch (error) {
      showMessage(
        "Google sign-in failed",
        error instanceof Error ? error.message : "Unknown error",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <Pressable style={styles.backButton} onPress={returnToPreviousScreen} disabled={loading}>
        <BackIcon width={20} height={20} color={colors.muted} />
      </Pressable>

      <MessageDialog
        visible={message !== null}
        title={message?.title ?? ""}
        message={message?.message ?? ""}
        onClose={() => setMessage(null)}
      />

      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.form}>
            <View style={styles.hero}>
              <OnHandWordmark width="100%" height={76} />

              <Text style={styles.title}>{isSignUp ? "Make it yours." : "Welcome back."}</Text>
              <Text style={styles.description}>
                {isSignUp
                  ? "A little more organized. A little more you."
                  : "Everything you need, right where you left it."}
              </Text>
            </View>

            <TextInput
              style={[sharedStyles.input, styles.input]}
              placeholder="Email"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!loading}
              value={email}
              onChangeText={setEmail}
            />

            <TextInput
              style={[sharedStyles.input, styles.input]}
              placeholder="Password"
              placeholderTextColor={colors.muted}
              secureTextEntry
              autoCapitalize="none"
              editable={!loading}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={handleSubmit}
            />

            <Pressable
              style={[sharedStyles.primaryButton, styles.button, loading && styles.disabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={[sharedStyles.primaryButtonText, styles.buttonText]}>
                {loading ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
              </Text>
            </Pressable>

            <View style={styles.separator}>
              <View style={styles.separatorLine} />
              <Text style={sharedStyles.subtitle}>or</Text>
              <View style={styles.separatorLine} />
            </View>

            <Pressable
              style={[styles.googleButton, loading && styles.disabled]}
              onPress={handleGoogleSignIn}
              disabled={loading}
            >
              <GoogleIcon width={20} height={20} />
              <Text style={styles.googleButtonText}>Continue with Google</Text>
            </Pressable>

            <Pressable
              style={styles.switchButton}
              disabled={loading}
              onPress={() => setIsSignUp((current) => !current)}
            >
              <Text style={styles.switchText}>
                {isSignUp ? "Already have an account? " : "Don't have an account? "}
                <Text style={styles.switchAction}>{isSignUp ? "Sign in" : "Sign up"}</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  backButton: {
    width: 40,
    height: 40,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  keyboardArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 24,
  },
  form: {
    width: "100%",
    maxWidth: 400,
    gap: 14,
  },
  hero: {
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  description: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 21,
  },
  input: {
    flex: 0,
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
  },
  button: {
    minHeight: 52,
    alignItems: "center",
    borderRadius: 10,
    paddingVertical: 14,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "700",
  },
  separator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 2,
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  googleButton: {
    minHeight: 52,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  googleButtonText: {
    color: colors.text,
    fontWeight: "600",
  },
  switchButton: {
    paddingVertical: 10,
  },
  switchText: {
    color: colors.muted,
    textAlign: "center",
  },
  switchAction: {
    color: colors.secondary,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.6,
  },
});
