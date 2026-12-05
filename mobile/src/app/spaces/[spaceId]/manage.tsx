import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import EditIcon from "@/assets/icons/edit.svg";
import ForwardIcon from "@/assets/icons/forward.svg";
import LogoutIcon from "@/assets/icons/logout.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import TrashIcon from "@/assets/icons/trash.svg";

import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import NameDialog from "@/components/dialogs/NameDialog";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";
import SpacePeople from "@/components/spaces/SpacePeople";

import { deleteSpace, removeSpaceMember, renameSpace, type Space } from "@/features/spaces/api";
import { useSpaces } from "@/features/spaces/hooks/useSpaces";
import { useConfirmation } from "@/hooks/useConfirmation";
import { clearUserCache } from "@/lib/cache";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function ManageSpaceScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const router = useRouter();

  const { spaces, loading, refreshing, authLoading, error, refreshError, userId, refresh } = useSpaces();

  const [name, setName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [operation, setOperation] = useState<"rename" | "exit" | null>(null);

  const space = spaces.find((item) => item.id === spaceId);

  const isOwner = space?.is_owner === true;
  const busy = operation !== null;

  const canManage =
    !!userId &&
    !!space &&
    !space.is_personal &&
    !loading &&
    !authLoading &&
    !refreshing &&
    !error &&
    !refreshError &&
    !busy;

  function openRename() {
    if (!space || !isOwner || !canManage) return;

    setNameError(null);
    setName(space.name);
  }

  async function saveName() {
    if (!space || !isOwner || !canManage || !name?.trim()) return;

    setOperation("rename");
    setNameError(null);

    try {
      await renameSpace(space.id, name.trim());

      setName(null);
      refresh();
    } catch (error) {
      setNameError(getErrorMessage(error, "Could not rename space"));
    } finally {
      setOperation(null);
    }
  }

  async function exitSpace(target: Space) {
    if (!userId || target.is_personal) {
      throw new Error("Unable to modify this space");
    }

    setOperation("exit");

    try {
      if (target.is_owner === true) {
        await deleteSpace(target.id);
      } else if (target.is_owner === false) {
        await removeSpaceMember(target.id, userId);
      } else {
        throw new Error("Unable to determine your role");
      }

      clearUserCache(userId);

      router.dismissTo("/(tabs)/spaces");
    } finally {
      setOperation(null);
    }
  }

  const departure = useConfirmation(!canManage, exitSpace, "Could not leave or delete space");

  const deleting = departure.target?.is_owner === true;

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <View style={sharedStyles.headerRow}>
        <SpaceBackButton />
        <Text style={sharedStyles.sectionTitle}>Manage Space</Text>
      </View>

      <NameDialog
        visible={name !== null}
        title="Rename space"
        value={name ?? ""}
        confirmLabel="Save"
        busy={operation === "rename"}
        disabled={!canManage || !isOwner}
        error={nameError}
        onChangeText={setName}
        onConfirm={saveName}
        onClose={() => setName(null)}
      />

      <MessageDialog
        visible={departure.target !== null}
        title={deleting ? "Delete space?" : "Leave space?"}
        message={
          deleting
            ? `"${departure.target?.name ?? ""}" and all of its lists, inventories, items, and invitations will be permanently deleted for everyone. This cannot be undone.`
            : `You will lose access to "${departure.target?.name ?? ""}" and its resources. You will need another invitation to rejoin.`
        }
        confirmLabel={deleting ? "Delete" : "Leave"}
        destructive
        busy={operation === "exit"}
        disabled={!canManage}
        error={departure.error}
        onConfirm={departure.confirm}
        onClose={departure.close}
      />

      <ScrollView contentContainerStyle={sharedStyles.scrollContent} showsVerticalScrollIndicator={false}>
        {authLoading || loading ? (
          <LoadingIndicator />
        ) : error ? (
          <Text style={sharedStyles.errorText}>{error}</Text>
        ) : !userId || !space || space.is_personal ? (
          <Text style={sharedStyles.errorText}>Shared space unavailable.</Text>
        ) : (
          <View style={styles.content}>
            <View style={styles.general}>
              <Text style={sharedStyles.sectionLabel}>General</Text>

              <Pressable
                style={styles.actionRow}
                accessibilityRole={isOwner ? "button" : undefined}
                disabled={!isOwner || !canManage}
                onPress={openRename}
              >
                {isOwner ? (
                  <EditIcon width={22} height={22} color={colors.secondary} />
                ) : (
                  <SharedIcon width={22} height={22} color={colors.secondary} />
                )}

                <View style={sharedStyles.itemDetails}>
                  <Text style={sharedStyles.itemTitle}>Space name</Text>
                  <Text style={sharedStyles.caption}>{space.name}</Text>
                </View>

                {isOwner && <ForwardIcon width={16} height={16} color={colors.muted} />}
              </Pressable>
            </View>

            <SpacePeople
              key={`${userId}:${space.id}:${space.is_owner}`}
              spaceId={space.id}
              spaceName={space.name}
              userId={userId}
              isOwner={isOwner}
            />

            {refreshError && (
              <Text style={sharedStyles.caption}>Showing saved information. Changes are temporarily unavailable.</Text>
            )}

            {typeof space.is_owner === "boolean" && (
              <Pressable
                style={[styles.dangerAction, !canManage && sharedStyles.disabled]}
                accessibilityRole="button"
                disabled={!canManage}
                onPress={() => departure.open(space)}
              >
                {isOwner ? (
                  <TrashIcon width={22} height={22} color={colors.danger} />
                ) : (
                  <LogoutIcon width={22} height={22} color={colors.danger} />
                )}

                <Text style={sharedStyles.dangerText}>{isOwner ? "Delete space" : "Leave space"}</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  general: {
    ...sharedStyles.card,
    gap: spacing.md,
  },
  actionRow: {
    ...sharedStyles.row,
    gap: spacing.md,
  },
  dangerAction: {
    ...sharedStyles.outlinedCard,
    ...sharedStyles.row,
    gap: spacing.md,
    backgroundColor: colors.dangerSurface,
    borderColor: colors.dangerBorder,
  },
});
