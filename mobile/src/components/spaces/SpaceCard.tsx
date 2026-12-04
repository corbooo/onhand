import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";
import OwnerIcon from "@/assets/icons/owner.svg";
import PersonalIcon from "@/assets/icons/personal_space.svg";
import SharedIcon from "@/assets/icons/shared_space.svg";

import type { Space } from "@/features/spaces/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SpaceCardProps = {
  space: Space;
  featured?: boolean;
  expanded?: boolean;
};

export default function SpaceCard({ space, featured = false, expanded = false }: SpaceCardProps) {
  const Icon = space.is_personal ? PersonalIcon : SharedIcon;
  const name = space.is_personal ? "Personal Space" : space.name;
  const description = space.is_personal
    ? expanded
      ? "Your lists and inventories, all in one place."
      : "Your private workspace"
    : space.is_owner === true
      ? "Owner"
      : space.is_owner === false
        ? "Member"
        : "Shared workspace";

  const iconSize = expanded ? 36 : 32;
  const arrowSize = expanded ? 20 : 16;

  const icon = <Icon width={iconSize} height={iconSize} color={colors.secondary} />;
  const arrow = <ForwardIcon width={arrowSize} height={arrowSize} color={featured ? colors.secondary : colors.muted} />;

  const details = (
    <View style={featured ? styles.details : sharedStyles.itemDetails}>
      <Text
        style={expanded ? sharedStyles.title : featured ? sharedStyles.sectionTitle : sharedStyles.itemTitle}
        numberOfLines={2}
      >
        {name}
      </Text>

      <View style={styles.description}>
        {!space.is_personal && space.is_owner === true && <OwnerIcon width={14} height={14} color={colors.primary} />}

        <Text style={[expanded ? sharedStyles.subtitle : sharedStyles.caption, featured && styles.featuredCaption]}>
          {description}
        </Text>
      </View>
    </View>
  );

  return (
    <Link href={{ pathname: "/spaces/[spaceId]", params: { spaceId: space.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        style={StyleSheet.flatten([
          sharedStyles.outlinedCard,
          featured ? sharedStyles.workspaceTile : styles.compact,
          featured && styles.featured,
          expanded && styles.expanded,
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
  expanded: {
    minHeight: 160,
  },
  featuredCaption: {
    color: colors.spaceMuted,
  },
  compact: {
    ...sharedStyles.row,
    gap: spacing.md,
  },
  icon: {
    ...sharedStyles.iconTarget,
    borderRadius: radius.sm,
    backgroundColor: colors.spaceSurface,
  },
  description: {
    ...sharedStyles.row,
    gap: spacing.xs,
  },
  details: {
    gap: spacing.xs,
  },
});
