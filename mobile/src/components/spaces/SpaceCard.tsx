import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";
import ForwardIcon from "@/assets/icons/forward.svg";

import type { Space } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function SpaceCard({ space }: { space: Space }) {
  const Icon = space.is_personal ? PersonalIcon : SharedIcon;

  return (
    <Link
      href={{
        pathname: "/spaces/[spaceId]",
        params: { spaceId: space.id },
      }}
      asChild
    >
      <Pressable style={StyleSheet.flatten([sharedStyles.card, styles.card])}>
        <Icon width={32} height={32} color={colors.secondary} />

        <View style={styles.info}>
          <Text style={sharedStyles.cardTitle}>
            {space.is_personal ? "Personal Space" : space.name}
          </Text>

          <Text style={sharedStyles.subtitle}>
            {space.is_personal ? "Your private workspace" : "Shared workspace"}
          </Text>
        </View>

        <ForwardIcon width={16} height={16} color={colors.muted} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
});
