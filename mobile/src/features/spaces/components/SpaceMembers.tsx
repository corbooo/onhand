import { useCallback, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AccountIcon, OwnerIcon, RefreshIcon, RemoveMemberIcon } from "@/icons";

import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";

import { getSpaceMembers, removeSpaceMember, type SpaceMember } from "@/features/spaces/api";

import { useConfirmation } from "@/hooks/useConfirmation";
import { useLiveCollection } from "@/hooks/useLiveCollection";
import { liveReadKeys } from "@/hooks/useRealtimeRead";

import { createThemedStyles, useTheme } from "@/theme/styles";

type SpaceMembersProps = { spaceId: string; userId: string; isOwner: boolean; action?: ReactNode };

export default function SpaceMembers({ spaceId, userId, isOwner, action }: SpaceMembersProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const {
    data: members,
    loading,
    error,
    busy,
    mutating: removing,
    refresh,
    mutate,
  } = useLiveCollection(
    liveReadKeys.members(spaceId),
    useCallback(() => getSpaceMembers(spaceId), [spaceId]),
  );

  const canRemove = isOwner && !busy && !error;

  function removeMember(member: SpaceMember) {
    return mutate(() => removeSpaceMember(spaceId, member.user_id));
  }

  const removal = useConfirmation(!canRemove, removeMember, "Could not remove member");

  return (
    <View style={sharedStyles.sectionCard}>
      <MessageDialog
        visible={removal.target !== null}
        title="Remove member?"
        message={`"${removal.target?.display_name ?? ""}" will lose access to this space and its resources.`}
        confirmLabel="Remove"
        destructive
        busy={removing}
        disabled={!canRemove}
        error={removal.error}
        onConfirm={removal.confirm}
        onClose={removal.close}
      />

      <View style={sharedStyles.rowBetween}>
        <Text style={sharedStyles.itemTitle}>{busy || error ? "Members" : `Members (${members.length})`}</Text>

        <View style={sharedStyles.row}>
          <Pressable style={[sharedStyles.iconTarget, loading && sharedStyles.disabled]} disabled={busy} onPress={refresh}>
            <RefreshIcon width={18} height={18} color={colors.muted} />
          </Pressable>

          {action}
        </View>
      </View>

      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <Text style={sharedStyles.errorText}>{error}</Text>
      ) : (
        members.map((member) => (
          <View key={member.user_id} style={[sharedStyles.itemRow, sharedStyles.itemDivider]}>
            <View style={styles.avatar}>
              <AccountIcon width={24} height={24} color={colors.secondary} />
            </View>

            <View style={sharedStyles.itemDetails}>
              <Text style={sharedStyles.itemTitle} numberOfLines={1}>
                {member.user_id === userId ? "You" : member.display_name}
              </Text>

              <Text style={sharedStyles.caption}>{member.is_owner ? "Owner" : "Member"}</Text>
            </View>

            {member.is_owner ? (
              <OwnerIcon width={22} height={22} color={colors.primary} />
            ) : isOwner ? (
              <Pressable
                style={[sharedStyles.iconTarget, !canRemove && sharedStyles.disabled]}
                disabled={!canRemove}
                onPress={() => removal.open(member)}
              >
                <RemoveMemberIcon width={22} height={22} color={colors.danger} />
              </Pressable>
            ) : null}
          </View>
        ))
      )}
    </View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({ avatar: { ...sharedStyles.roundIconTarget, backgroundColor: colors.spaceSurface } }),
);
