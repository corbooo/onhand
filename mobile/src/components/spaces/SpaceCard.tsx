import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";

import type { Space } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SpaceCardProps = {
  space: Space;
  featured?: boolean;
};

export default function SpaceCard({ space, featured = false }: SpaceCardProps) {
  const Icon = space.is_personal ? PersonalIcon : SharedIcon;
  const name = space.is_personal ? "Personal Space" : space.name;
  const description = space.is_personal ? "Your private workspace" : "Shared workspace";

  const icon = <Icon width={32} height={32} color={colors.secondary} />;
  const arrow = (
    <ForwardIcon width={16} height={16} color={featured ? colors.secondary : colors.muted} />
  );

  const details = (
    <View style={featured ? styles.details : sharedStyles.itemDetails}>
      <Text style={featured ? sharedStyles.sectionTitle : sharedStyles.itemTitle} numberOfLines={2}>
        {name}
      </Text>
      <Text style={[sharedStyles.caption, featured && styles.featuredCaption]}>{description}</Text>
    </View>
  );

  return (
    <Link href={{ pathname: "/spaces/[spaceId]", params: { spaceId: space.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        style={StyleSheet.flatten([
          sharedStyles.card,
          featured ? sharedStyles.workspaceTile : styles.compact,
          featured && styles.featured,
        ])}
      >
        {featured ? (
          <>
            <View style={sharedStyles.rowBetween}>
              {icon}
              {arrow}
            </View>
            {details}
          </>
        ) : (
          <>
            <View style={styles.icon}>{icon}</View>
            {details}
            {arrow}
          </>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  featured: {
    backgroundColor: colors.spaceSurface,
    borderColor: colors.spaceBorder,
  },
  compact: {
    ...sharedStyles.row,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: {
    ...sharedStyles.iconTarget,
    borderRadius: radius.sm,
    backgroundColor: colors.spaceSurface,
  },
  details: {
    gap: spacing.xs,
  },
  featuredCaption: {
    color: colors.spaceMuted,
  },
});
