import { useState } from "react";
import { Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import ClockIcon from "@/assets/icons/clock.svg";
import CopyIcon from "@/assets/icons/copy.svg";
import ShareIcon from "@/assets/icons/share.svg";

import Dialog from "@/components/dialogs/Dialog";

import type { SpaceInvitation } from "@/features/spaces/api";
import { getErrorMessage } from "@/lib/errors";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, radius, spacing } from "@/theme/tokens";

type InvitationDialogProps = {
  invitation: SpaceInvitation;
  spaceName: string;
  onClose: () => void;
};

export default function InvitationDialog({ invitation, spaceName, onClose }: InvitationDialogProps) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copyCode() {
    setError(null);

    try {
      const success = await Clipboard.setStringAsync(invitation.code);

      if (!success) throw new Error("Could not copy invitation code");

      setCopied(true);
    } catch (error) {
      setError(getErrorMessage(error, "Could not copy code"));
    }
  }

  async function shareCode() {
    setError(null);

    try {
      await Share.share({
        message: `Join "${spaceName}" on onhand using this invitation code:\n\n${invitation.code}`,
      });
    } catch (error) {
      setError(getErrorMessage(error, "Could not share code"));
    }
  }

  return (
    <Dialog visible title="Invite member" confirmLabel="Done" error={error} onClose={onClose}>
      <Text style={sharedStyles.paragraph}>Share this code to invite someone to {spaceName}.</Text>

      <View style={styles.codeCard}>
        <Text selectable style={styles.code}>
          {invitation.code}
        </Text>
      </View>

      <View style={styles.inline}>
        <ClockIcon width={16} height={16} color={colors.muted} />
        <Text style={sharedStyles.caption}>Single-use · Expires after 24 hours</Text>
      </View>

      <Text style={sharedStyles.caption}>This code will not be displayed again after closing.</Text>

      <Pressable style={styles.action} onPress={copyCode}>
        <CopyIcon width={20} height={20} color={colors.secondary} />
        <Text style={sharedStyles.actionText}>{copied ? "Copied!" : "Copy code"}</Text>
      </Pressable>

      {Platform.OS !== "web" && (
        <Pressable style={styles.action} onPress={shareCode}>
          <ShareIcon width={20} height={20} color={colors.secondary} />
          <Text style={sharedStyles.actionText}>Share code</Text>
        </Pressable>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  codeCard: {
    ...sharedStyles.outlinedCard,
    ...sharedStyles.center,
    backgroundColor: colors.spaceSurface,
    borderColor: colors.spaceBorder,
  },
  code: {
    fontSize: fontSize.heading,
    fontWeight: "700",
    color: colors.secondary,
    textAlign: "center",
    letterSpacing: 1,
  },
  inline: {
    ...sharedStyles.row,
    gap: spacing.sm,
  },
  action: {
    ...sharedStyles.button,
    ...sharedStyles.row,
    ...sharedStyles.outline,
    gap: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.spaceSurface,
    borderColor: colors.spaceBorder,
  },
});
