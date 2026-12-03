import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";

import CollapsibleTopBar, { useCollapsibleTopBar } from "@/components/ui/CollapsibleTopBar";
import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import NameDialog from "@/components/dialogs/NameDialog";
import PageHeader from "@/components/ui/PageHeader";
import SpaceCard from "@/components/spaces/SpaceCard";

import { useScreenActions } from "@/context/MenuContext";
import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { createSpace } from "@/features/spaces/api";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SpacesScreen() {
  const router = useRouter();
  const { spaces, loading, refreshing, error, refreshError, userId } = useSpaces();
  const { handleScroll, handleHeaderLayout, compactHeaderStyle } = useCollapsibleTopBar();

  const personalSpace = spaces.find((space) => space.is_personal);
  const sharedSpaces = spaces.filter((space) => !space.is_personal);

  const [name, setName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const canCreate = !!userId && !loading && !refreshing && !error && !refreshError && !creating;

  function openEditor() {
    setNameError(null);
    setName("");
  }

  async function saveSpace() {
    if (!canCreate || !name?.trim()) return;

    setCreating(true);
    setNameError(null);

    try {
      const space = await createSpace(name.trim());

      setName(null);
      router.push({
        pathname: "/spaces/[spaceId]",
        params: { spaceId: space.id },
      });
    } catch (error) {
      setNameError(getErrorMessage(error, "Could not create space"));
    } finally {
      setCreating(false);
    }
  }

  useScreenActions([
    {
      id: "create-space",
      label: "New Space",
      enabled: canCreate,
      onPress: openEditor,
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
        visible={name !== null}
        title="New Space"
        value={name ?? ""}
        confirmLabel="Create"
        busy={creating}
        disabled={!canCreate}
        error={nameError}
        onChangeText={setName}
        onConfirm={saveSpace}
        onClose={() => setName(null)}
      />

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
              <Text style={sharedStyles.sectionTitle}>Shared spaces</Text>
              {sharedSpaces.length === 0 ? (
                <EmptyState
                  icon={<SharedIcon width={36} height={36} color={colors.secondary} />}
                  title="No shared spaces yet"
                  hint="Create your first shared space"
                  onPress={canCreate ? openEditor : undefined}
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
});
