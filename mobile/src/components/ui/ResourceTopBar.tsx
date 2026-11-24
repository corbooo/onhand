import type { ReactNode } from "react";
import type { LayoutChangeEvent, StyleProp, ViewStyle } from "react-native";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import SpaceBackButton from "@/components/navigation/SpaceBackButton";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, radius, spacing } from "@/theme/tokens";

export function useResourceTopBar() {
  const scrollY = useSharedValue(0);
  const headerBottom = useSharedValue(0);

  function handleHeaderLayout(event: LayoutChangeEvent) {
    const { y, height } = event.nativeEvent.layout;
    headerBottom.value = y + height;
  }

  const handleScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const compactHeaderStyle = useAnimatedStyle(() => ({
    opacity:
      headerBottom.value > 0
        ? interpolate(
            scrollY.value,
            [Math.max(0, headerBottom.value - 48), headerBottom.value],
            [0, 1],
            Extrapolation.CLAMP,
          )
        : 0,
  }));

  return { handleScroll, handleHeaderLayout, compactHeaderStyle };
}

type ResourceTopBarProps = {
  icon: ReactNode;
  spaceName?: string;
  title?: string;
  summary: ReactNode;
  animatedStyle: ReturnType<typeof useResourceTopBar>["compactHeaderStyle"];
};

export default function ResourceTopBar({
  icon,
  spaceName,
  title,
  summary,
  animatedStyle,
}: ResourceTopBarProps) {
  return (
    <View style={styles.topBar}>
      <SpaceBackButton />

      {title && (
        <Animated.View style={[styles.content, animatedStyle]}>
          <View style={styles.icon}>{icon}</View>

          <View style={styles.details}>
            <Text style={sharedStyles.resourceLabel} numberOfLines={1}>
              {spaceName}
            </Text>
            <Text style={sharedStyles.cardTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.summary} numberOfLines={1}>
              {summary}
            </Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 72,
  },
  content: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  details: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  summary: {
    fontSize: fontSize.caption,
    color: colors.muted,
  },
});
