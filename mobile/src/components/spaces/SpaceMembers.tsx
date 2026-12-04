import { useCallback, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import AccountIcon from "@/assets/icons/account.svg";
import OwnerIcon from "@/assets/icons/owner.svg";
import RefreshIcon from "@/assets/icons/refresh.svg";

import LoadingIndicator from "@/components/ui/LoadingIndicator";

import { getSpaceMembers, type SpaceMember } from "@/features/spaces/api";
import { useForegroundFocusEffect } from "@/hooks/useForegroundFocusEffect";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, spacing } from "@/theme/tokens";

type SpaceMembersProps = {
  spaceId: string;
  userId: string;
  action?: ReactNode;
};

export default function SpaceMembers({ spaceId, userId, action }: SpaceMembersProps) {
  const [members, setMembers] = useState<SpaceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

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

  return (
    <View style={styles.card}>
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

            {member.is_owner && <OwnerIcon width={22} height={22} color={colors.primary} />}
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
