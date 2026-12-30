import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import { ForwardIcon, OwnerIcon, PersonalIcon, SharedIcon } from "@/icons";

import type { Space } from "@/features/spaces/api";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type SpaceCardProps = { space: Space; featured?: boolean; expanded?: boolean };

export default function SpaceCard({ space, featured = false, expanded = false }: SpaceCardProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const Icon = space.is_personal ? PersonalIcon : SharedIcon;
  const name = space.is_personal ? "Personal Space" : space.name;
  const description = space.is_owner ? "Owner" : space.is_owner === false ? "Member" : "Shared";
  const iconSize = expanded ? 36 : 32;
  const arrowSize = expanded ? 20 : 16;

  const icon = <Icon width={iconSize} height={iconSize} color={colors.secondary} />;
  const arrow = <ForwardIcon width={arrowSize} height={arrowSize} color={featured ? colors.secondary : colors.muted} />;

  const details = (
    <View style={sharedStyles.itemDetails}>
      <Text style={expanded ? sharedStyles.sectionTitle : sharedStyles.itemTitle} numberOfLines={2}>
        {name}
      </Text>

      {!space.is_personal && (
        <View style={styles.description}>
          {space.is_owner === true && <OwnerIcon width={14} height={14} color={colors.primary} />}

          <Text style={sharedStyles.caption}>{description}</Text>
        </View>
      )}
    </View>
  );

  return (
    <Link href={{ pathname: "/spaces/[spaceId]", params: { spaceId: space.id } }} asChild>
      <Pressable
        style={StyleSheet.flatten([
          sharedStyles.outlinedCard,
          styles.compact,
          featured && sharedStyles.workspaceTile,
          featured && styles.featured,
          expanded && styles.expanded,
        ])}
      >
        {icon}
        {details}
        {(!featured || expanded) && arrow}
      </Pressable>
    </Link>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    featured: { backgroundColor: colors.spaceSurface, borderColor: colors.spaceBorder },
    expanded: { minHeight: 84 },

    compact: { ...sharedStyles.row, gap: spacing.sm },
    description: { ...sharedStyles.row, gap: spacing.xs },
  }),
);
