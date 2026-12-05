import { useCallback, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import AccountIcon from "@/assets/icons/account.svg";
import OwnerIcon from "@/assets/icons/owner.svg";
import RefreshIcon from "@/assets/icons/refresh.svg";
import RemoveMemberIcon from "@/assets/icons/remove_member.svg";

import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";

import { getSpaceMembers, removeSpaceMember, Space, type SpaceMember } from "@/features/spaces/api";
import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";
import { useConfirmation } from "@/hooks/useConfirmation";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, spacing } from "@/theme/tokens";

type SpaceMembersProps = {
  spaceId: string;
  userId: string;
  isOwner: boolean;
  action?: ReactNode;
};

export default function SpaceMembers({ spaceId, userId, isOwner, action }: SpaceMembersProps) {
  const [members, setMembers] = useState<SpaceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const [removing, setRemoving] = useState(false);

  const busy = loading || removing;
  const canRemove = isOwner && !busy && !error;

  useForegroundFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);
      setError(null);

      getSpaceMembers(spaceId)
        .then((data) => {
          if (active) setMembers(data);
        })
        .catch((error) => {
          if (!active) return;

          setMembers([]);
          setError(getErrorMessage(error, "Could not load members"));
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [spaceId, revision]),
  );

  async function removeMember(member: SpaceMember) {
    setRemoving(true);

    try {
      await removeSpaceMember(spaceId, member.user_id);
    } finally {
      setRemoving(false);
      setRevision((current) => current + 1);
    }
  }

  const removal = useConfirmation(!canRemove, removeMember, "Could not remove member");

  return (
    <View style={styles.card}>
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
        <Text style={sharedStyles.itemTitle}>{loading || error ? "Members" : `Members (${members.length})`}</Text>

        <View style={sharedStyles.row}>
          <Pressable
            style={[sharedStyles.iconTarget, loading && sharedStyles.disabled]}
            accessibilityLabel="Refresh members"
            disabled={loading}
            onPress={() => setRevision((current) => current + 1)}
          >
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

const styles = StyleSheet.create({
  card: {
    ...sharedStyles.card,
    gap: spacing.sm,
  },
  avatar: {
    ...sharedStyles.iconTarget,
    borderRadius: layout.touchTarget / 2,
    backgroundColor: colors.spaceSurface,
  },
});
