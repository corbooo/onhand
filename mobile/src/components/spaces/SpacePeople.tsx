import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import ClockIcon from "@/assets/icons/clock.svg";
import InviteIcon from "@/assets/icons/invite.svg";
import JoinIcon from "@/assets/icons/join_space.svg";
import RefreshIcon from "@/assets/icons/refresh.svg";
import RevokeIcon from "@/assets/icons/revoke_invite.svg";

import InvitationDialog from "@/components/spaces/InvitationDialog";
import LoadingIndicator from "@/components/ui/LoadingIndicator";
import MessageDialog from "@/components/dialogs/MessageDialog";
import SpaceMembers from "@/components/spaces/SpaceMembers";

import {
  createSpaceInvitation,
  getSpaceInvitations,
  revokeSpaceInvitation,
  type SpaceInvitation,
  type SpaceInvitationSummary,
} from "@/features/spaces/api";

import { useConfirmation } from "@/hooks/useConfirmation";
import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SpacePeopleProps = {
  spaceId: string;
  spaceName: string;
  userId: string;
  isOwner: boolean;
};

export default function SpacePeople({ spaceId, spaceName, userId, isOwner }: SpacePeopleProps) {
  const [invitations, setInvitations] = useState<SpaceInvitationSummary[]>([]);
  const [generated, setGenerated] = useState<SpaceInvitation | null>(null);

  const [loading, setLoading] = useState(isOwner);
  const [mutating, setMutating] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [revision, setRevision] = useState(0);

  const busy = loading || mutating;
  const canManage = isOwner && !busy && !loadError;

  useForegroundFocusEffect(
    useCallback(() => {
      if (!isOwner) return;

      let active = true;

      setLoading(true);
      setLoadError(null);

      getSpaceInvitations(spaceId)
        .then((data) => {
          if (active) setInvitations(data);
        })
        .catch((error) => {
          if (!active) return;

          setInvitations([]);
          setLoadError(getErrorMessage(error, "Could not load invitations"));
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [spaceId, revision, isOwner]),
  );

  function refresh() {
    setRevision((current) => current + 1);
  }

  async function generate() {
    if (!canManage) return;

    setMutating(true);
    setActionError(null);

    try {
      const invitation = await createSpaceInvitation(spaceId);

      setGenerated(invitation);
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not generate invitation"));
    } finally {
      setMutating(false);
      refresh();
    }
  }

  async function revoke(invitation: SpaceInvitationSummary) {
    setMutating(true);
    setActionError(null);

    try {
      await revokeSpaceInvitation(spaceId, invitation.id);
    } finally {
      setMutating(false);
      refresh();
    }
  }

  const revocation = useConfirmation(!canManage, revoke, "Could not revoke invitation");

  const inviteButton = isOwner ? (
    <Pressable
      style={[styles.inviteButton, !canManage && sharedStyles.disabled]}
      disabled={!canManage}
      onPress={generate}
    >
      <InviteIcon width={20} height={20} color={colors.secondary} />
      <Text style={sharedStyles.actionText}>Invite</Text>
    </Pressable>
  ) : undefined;

  return (
    <>
      <SpaceMembers spaceId={spaceId} userId={userId} isOwner={isOwner} action={inviteButton} />

      {isOwner && (
        <View style={styles.card}>
          {generated && (
            <InvitationDialog
              key={generated.id}
              invitation={generated}
              spaceName={spaceName}
              onClose={() => setGenerated(null)}
            />
          )}

          <MessageDialog
            visible={revocation.target !== null}
            title="Revoke invitation?"
            message="This invitation code will no longer be usable."
            confirmLabel="Revoke"
            destructive
            busy={mutating}
            disabled={!canManage}
            error={revocation.error}
            onConfirm={revocation.confirm}
            onClose={revocation.close}
          />

          <Text style={sharedStyles.itemTitle}>Active Invitations</Text>

          <View style={sharedStyles.rowBetween}>
            <Text style={sharedStyles.caption}>
              {loading
                ? "Loading invitations..."
                : loadError
                  ? "Invitations unavailable"
                  : `${invitations.length} active`}
            </Text>

            <Pressable
              style={[sharedStyles.iconTarget, busy && sharedStyles.disabled]}
              accessibilityLabel="Refresh invitations"
              disabled={busy}
              onPress={refresh}
            >
              <RefreshIcon width={18} height={18} color={colors.muted} />
            </Pressable>
          </View>

          <View style={sharedStyles.separator} />

          {loadError && <Text style={sharedStyles.errorText}>{loadError}</Text>}

          {actionError && <Text style={sharedStyles.errorText}>{actionError}</Text>}

          {loading ? (
            <LoadingIndicator />
          ) : loadError ? null : invitations.length === 0 ? (
            <View style={styles.empty}>
              <JoinIcon width={28} height={28} color={colors.muted} />
              <Text style={sharedStyles.caption}>No active invitations</Text>
            </View>
          ) : (
            invitations.map((invitation, index) => (
              <View key={invitation.id} style={[sharedStyles.itemRow, index > 0 && sharedStyles.itemDivider]}>
                <ClockIcon width={20} height={20} color={colors.secondary} />

                <View style={sharedStyles.itemDetails}>
                  <Text style={sharedStyles.itemTitle}>Invitation</Text>

                  <Text style={sharedStyles.caption}>Expires {new Date(invitation.expires_at).toLocaleString()}</Text>
                </View>

                <Pressable
                  style={[sharedStyles.iconTarget, !canManage && sharedStyles.disabled]}
                  accessibilityLabel="Revoke invitation"
                  disabled={!canManage}
                  onPress={() => revocation.open(invitation)}
                >
                  <RevokeIcon width={22} height={22} color={colors.danger} />
                </Pressable>
              </View>
            ))
          )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    ...sharedStyles.card,
    gap: spacing.sm,
  },
  inviteButton: {
    ...sharedStyles.button,
    ...sharedStyles.row,
    gap: spacing.sm,
    backgroundColor: colors.spaceSurface,
  },
  empty: {
    ...sharedStyles.center,
    padding: spacing.md,
    gap: spacing.sm,
  },
});
