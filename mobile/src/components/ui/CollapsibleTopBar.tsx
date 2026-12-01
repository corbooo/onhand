import type { ReactNode } from "react";
import type { LayoutChangeEvent } from "react-native";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import ConnectionIndicator from "@/components/ui/ConnectionIndicator";
import type { ConnectionIndicatorProps } from "@/components/ui/ConnectionIndicator";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

export function useCollapsibleTopBar() {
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

type CollapsibleTopBarProps = {
  icon: ReactNode;
  title?: string;
  label?: string;
  summary?: ReactNode;
  connection?: ConnectionIndicatorProps;
  leading?: ReactNode;
  trailing?: ReactNode;
  animatedStyle: ReturnType<typeof useCollapsibleTopBar>["compactHeaderStyle"];
};

export default function CollapsibleTopBar({
  icon,
  title,
  label,
  summary,
  connection,
  leading,
  trailing,
  animatedStyle,
}: CollapsibleTopBarProps) {
  return (
    <View style={[styles.topBar, !leading && styles.tabBar]}>
      {leading}

      {title && (
        <Animated.View style={[styles.content, animatedStyle]}>
          <View style={styles.icon}>{icon}</View>

          <View style={styles.details}>
            {label && (
              <Text style={sharedStyles.resourceLabel} numberOfLines={1}>
                {label}
              </Text>
            )}

            <Text style={sharedStyles.itemTitle} numberOfLines={1}>
              {title}
            </Text>

            {summary != null && (
              <Text style={sharedStyles.caption} numberOfLines={1}>
                {summary}
              </Text>
            )}
          </View>
        </Animated.View>
      )}

      {connection && <ConnectionIndicator {...connection} />}
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 64,
  },
  tabBar: {
    minHeight: layout.touchTarget,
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
    borderRadius: radius.sm,
  },
  details: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
