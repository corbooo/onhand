
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import CheckmarkIcon from "@/assets/icons/checkmark.svg";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export type ConnectionIndicatorProps = {
  refreshing: boolean;
  refreshError: string | null;
  ready: boolean;
};

const SUCCESS_DURATION = 1_800;

export default function ConnectionIndicator({
  refreshing,
  refreshError,
  ready,
}: ConnectionIndicatorProps) {
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (refreshing || refreshError || !ready) {
      setShowSuccess(false);
      return;
    }

    setShowSuccess(true);

    const timer = setTimeout(
      () => setShowSuccess(false),
      SUCCESS_DURATION,
    );

    return () => clearTimeout(timer);
  }, [refreshing, refreshError, ready]);

  const status = refreshing
    ? "syncing"
    : refreshError
      ? "saved"
      : ready && showSuccess
        ? "synced"
        : null;

  const color =
    status === "syncing"
      ? colors.folder
      : status === "synced"
        ? colors.secondary
        : colors.muted;

  const label =
    status === "syncing"
      ? "Syncing"
      : status === "synced"
        ? "Up to date"
        : "Saved data";

  return (
    <View style={styles.slot} pointerEvents="none">
      {status && (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(180)}
          style={styles.indicator}
          accessible
          accessibilityLabel={label}
          accessibilityLiveRegion="polite"
        >
          {status === "syncing" ? (
            <ActivityIndicator size="small" color={color} />
          ) : status === "synced" ? (
            <CheckmarkIcon width={16} height={16} color={color} />
          ) : (
            <View style={[styles.dot, { backgroundColor: color }]} />
          )}

          <Text style={[sharedStyles.caption, { color }]}>
            {label}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    width: 96,
    flexShrink: 0,
    alignItems: "flex-end",
    justifyContent: "center",
    marginLeft: "auto",
  },
  indicator: {
    ...sharedStyles.row,
    gap: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
