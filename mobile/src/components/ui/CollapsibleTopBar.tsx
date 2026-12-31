import type { ReactNode } from "react";
import type { LayoutChangeEvent } from "react-native";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useDerivedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import ConnectionIndicator from "@/components/ui/ConnectionIndicator";
import type { ConnectionIndicatorProps } from "@/components/ui/ConnectionIndicator";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { layout, spacing } from "@/theme/tokens";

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

  const collapseProgress = useDerivedValue(() =>
    headerBottom.value > 0 ? interpolate(scrollY.value, [Math.max(0, headerBottom.value - 48), headerBottom.value], [0, 1], Extrapolation.CLAMP) : 0,
  );

  function resetScroll() {
    scrollY.value = 0;
  }

  return { handleScroll, handleHeaderLayout, collapseProgress, resetScroll };
}

type CollapsibleTopBarProps = {
  icon: ReactNode;
  title?: string;
  label?: string;
  summary?: ReactNode;
  connection?: ConnectionIndicatorProps;
  leading?: ReactNode;
  trailing?: ReactNode;
  collapseProgress: ReturnType<typeof useCollapsibleTopBar>["collapseProgress"];
};

export default function CollapsibleTopBar({ icon, title, label, summary, connection, leading, trailing, collapseProgress }: CollapsibleTopBarProps) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  const titleStyle = useAnimatedStyle(() => ({ opacity: collapseProgress.value }));

  return (
    <View style={[styles.topBar, !leading && styles.tabBar]}>
      {leading}

      {title && (
        <Animated.View style={[styles.content, titleStyle]}>
          {!leading && <View style={styles.icon}>{icon}</View>}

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

      {connection && (
        <View pointerEvents="none" style={styles.status}>
          <ConnectionIndicator {...connection} />
        </View>
      )}
      {trailing}
    </View>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({
    status: { marginLeft: "auto", flexShrink: 0 },
    topBar: { ...sharedStyles.row, gap: spacing.sm, minHeight: 52 },
    tabBar: { minHeight: layout.touchTarget },
    content: { ...sharedStyles.row, flex: 1, minWidth: 0, gap: spacing.xs },
    icon: { ...sharedStyles.center },
    details: { ...sharedStyles.itemDetails, gap: 2 },
  }),
);
