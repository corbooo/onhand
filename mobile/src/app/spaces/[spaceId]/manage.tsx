import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import EditIcon from "@/assets/icons/edit.svg";
import LogoutIcon from "@/assets/icons/logout.svg";

import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";
import SpacePeople from "@/components/spaces/SpacePeople";

import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { removeSpaceMember, type Space } from "@/features/spaces/api";
import { useConfirmation } from "@/hooks/useConfirmation";
import { clearUserCache } from "@/lib/cache";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function ManageSpaceScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { spaces, loading, authLoading, error, userId } = useSpaces();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function leaveSpace(target: Space) {
    if (!userId || target.is_owner !== false) {
      throw new Error("Unable to leave this space");
    }

    setLeaving(true);

    try {
      await removeSpaceMember(target.id, userId);

      clearUserCache(userId);

      router.dismissTo("/(tabs)/spaces");
    } finally {
      setLeaving(false);
    }
  }

  const departure = useConfirmation(leaving, leaveSpace, "Could not leave space");

  const space = spaces.find((item) => item.id === spaceId);

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <View style={sharedStyles.headerRow}>
        <SpaceBackButton />
        <Text style={sharedStyles.sectionTitle}>Manage Space</Text>
      </View>

      <ScrollView contentContainerStyle={sharedStyles.scrollContent}>
        <MessageDialog
          visible={departure.target !== null}
          title="Leave space?"
          message={`You will lose access to "${departure.target?.name ?? ""}" and its resources. You will need another invitation to rejoin.`}
          confirmLabel="Leave"
          destructive
          busy={leaving}
          error={departure.error}
          onConfirm={departure.confirm}
          onClose={departure.close}
        />

        {authLoading || loading ? (
          <LoadingIndicator />
        ) : error ? (
          <Text style={sharedStyles.errorText}>{error}</Text>
        ) : !userId || !space || space.is_personal ? (
          <Text style={sharedStyles.errorText}>Shared space unavailable.</Text>
        ) : (
          <View style={{ gap: spacing.md }}>
            <View style={[sharedStyles.card, { gap: spacing.md }]}>
              <Text style={sharedStyles.sectionLabel}>General</Text>

              <View style={[sharedStyles.row, { gap: spacing.md }]}>
                <EditIcon width={22} height={22} color={colors.secondary} />

                <View style={sharedStyles.itemDetails}>
                  <Text style={sharedStyles.itemTitle}>Space name</Text>
                  <Text style={sharedStyles.caption}>{space.name}</Text>
                </View>
              </View>
            </View>

            <SpacePeople
              key={`${userId}:${space.id}:${space.is_owner}`}
              spaceId={space.id}
              spaceName={space.name}
              userId={userId}
              isOwner={space.is_owner === true}
            />

            {space.is_owner === false && (
              <Pressable
                style={[
                  sharedStyles.outlinedCard,
                  sharedStyles.row,
                  {
                    gap: spacing.md,
                    backgroundColor: colors.dangerSurface,
                    borderColor: colors.dangerBorder,
                  },
                  leaving && sharedStyles.disabled,
                ]}
                disabled={leaving}
                onPress={() => departure.open(space)}
              >
                <LogoutIcon width={22} height={22} color={colors.danger} />
                <Text style={sharedStyles.dangerText}>Leave space</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
