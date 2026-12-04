import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import AddIcon from "@/assets/icons/add.svg";
import JoinIcon from "@/assets/icons/join_space.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import Dialog from "@/components/dialogs/Dialog";
import EmptyState from "@/components/ui/EmptyState";
import FormInput from "@/components/ui/FormInput";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import NameDialog from "@/components/dialogs/NameDialog";
import PageHeader from "@/components/ui/PageHeader";
import SectionHeading from "@/components/ui/SectionHeading";
import SpaceCard from "@/components/spaces/SpaceCard";

import { useScreenActions } from "@/context/MenuContext";
import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { createSpace, joinSpace } from "@/features/spaces/api";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

export default function SpacesScreen() {
  const router = useRouter();
  const { spaces, loading, refreshing, error, refreshError, userId } = useSpaces();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const personalSpace = spaces.find((space) => space.is_personal);
  const sharedSpaces = spaces.filter((space) => !space.is_personal);

  const [mode, setMode] = useState<"create" | "join" | null>(null);
  const [value, setValue] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = !!userId && !loading && !refreshing && !error && !refreshError && !submitting;

  function openEditor(nextMode: "create" | "join") {
    setDialogError(null);
    setValue("");
    setMode(nextMode);
  }

  async function submitSpace() {
    if (!canSubmit || !mode || !value?.trim()) return;

    setSubmitting(true);
    setDialogError(null);

    try {
      const space = mode === "create" ? await createSpace(value.trim()) : await joinSpace(value.trim());

      setMode(null);

      router.push({
        pathname: "/spaces/[spaceId]",
        params: { spaceId: space.id },
      });
    } catch (error) {
      setDialogError(getErrorMessage(error, "Could not save space"));
    } finally {
      setSubmitting(false);
    }
  }

  useScreenActions([
    {
      id: "create-space",
      label: "New Space",
      enabled: canSubmit,
      onPress: () => openEditor("create"),
    },
    {
      id: "join-space",
      label: "Join Space",
      enabled: canSubmit,
      onPress: () => openEditor("join"),
    },
  ]);

  return (
    <SafeAreaView style={[sharedStyles.screen, sharedStyles.topLevelScreen]}>
      <CollapsibleTopBar
        title="Spaces"
        icon={<SpacesIcon width={26} height={26} color={colors.secondary} />}
        connection={userId ? { refreshing, refreshError, ready: !loading && !error } : undefined}
        animatedStyle={compactHeaderStyle}
      />

      <NameDialog
        visible={mode === "create"}
        title="New Space"
        value={value}
        confirmLabel="Create"
        busy={submitting}
        disabled={!canSubmit}
        error={dialogError}
        onChangeText={setValue}
        onConfirm={submitSpace}
        onClose={() => setMode(null)}
      />

      <Dialog
        visible={mode === "join"}
        title="Join Space"
        confirmLabel="Join"
        busy={submitting}
        disabled={!canSubmit}
        confirmDisabled={!value.trim()}
        error={dialogError}
        onConfirm={submitSpace}
        onClose={() => setMode(null)}
      >
        <Text style={sharedStyles.caption}>Enter an invitation code to join a shared space.</Text>

        <FormInput
          placeholder="Invitation code"
          value={value}
          onChangeText={setValue}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={64}
          editable={canSubmit}
        />
      </Dialog>

      <Animated.ScrollView
        contentContainerStyle={[sharedStyles.scrollContent, styles.page]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          title="Spaces"
          subtitle="Everything, organized."
          icon={<SpacesIcon width={36} height={36} color={colors.secondary} />}
          onLayout={handleHeaderLayout}
        />

        {loading ? (
          <LoadingIndicator />
        ) : !userId ? (
          <EmptyState
            icon={<PersonalIcon width={72} height={72} color={colors.secondary} />}
            title="Welcome to onhand"
            hint="Sign in or create an account"
            onPress={() => router.push("/sign-in")}
            variant="page"
          />
        ) : error ? (
          <Text style={sharedStyles.errorText}>{error}</Text>
        ) : (
          <>
            <View style={sharedStyles.pageSection}>
              <Text style={sharedStyles.sectionLabel}>Your workspace</Text>
              {personalSpace ? (
                <SpaceCard space={personalSpace} featured expanded />
              ) : (
                <Text style={sharedStyles.caption}>Your personal space is unavailable.</Text>
              )}
            </View>

            <View style={sharedStyles.pageSection}>
              <SectionHeading
                title="Shared spaces"
                action={
                  <View style={styles.headerActions}>
                    <Pressable
                      style={[styles.joinButton, !canSubmit && sharedStyles.disabled]}
                      disabled={!canSubmit}
                      onPress={() => openEditor("join")}
                    >
                      <JoinIcon width={20} height={20} color={colors.secondary} />
                      <Text style={sharedStyles.actionText}>Join</Text>
                    </Pressable>

                    <Pressable
                      style={[styles.createButton, !canSubmit && sharedStyles.disabled]}
                      disabled={!canSubmit}
                      onPress={() => openEditor("create")}
                    >
                      <AddIcon width={24} height={24} color={colors.onPrimary} />
                    </Pressable>
                  </View>
                }
              />
              {sharedSpaces.length === 0 ? (
                <EmptyState
                  icon={<SharedIcon width={36} height={36} color={colors.secondary} />}
                  title="No shared spaces yet"
                  hint="Create your first shared space"
                  onPress={canSubmit ? () => openEditor("create") : undefined}
                />
              ) : (
                sharedSpaces.map((space) => <SpaceCard key={space.id} space={space} />)
              )}
            </View>
          </>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
  },
  headerActions: {
    ...sharedStyles.row,
    gap: spacing.sm,
  },
  joinButton: {
    ...sharedStyles.button,
    ...sharedStyles.row,
    ...sharedStyles.outline,
    gap: spacing.sm,
    borderColor: colors.spaceBorder,
    backgroundColor: colors.spaceSurface,
  },
  createButton: {
    ...sharedStyles.iconTarget,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
});
