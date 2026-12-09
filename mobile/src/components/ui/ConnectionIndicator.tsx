import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { SyncIcon, SyncErrorIcon, WarningIcon } from "@/icons";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export type ConnectionIndicatorProps = {
  refreshing: boolean;
  refreshError: string | null;
  ready: boolean;
};

const SUCCESS_DURATION = 1_800;

export default function ConnectionIndicator({ refreshing, refreshError, ready }: ConnectionIndicatorProps) {
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (refreshing || refreshError || !ready) {
      setShowSuccess(false);
      return;
    }

    setShowSuccess(true);

    const timer = setTimeout(() => setShowSuccess(false), SUCCESS_DURATION);

    return () => clearTimeout(timer);
  }, [refreshing, refreshError, ready]);

  const status = refreshing ? "syncing" : refreshError ? "saved" : ready && showSuccess ? "synced" : null;

  const color = status === "syncing" ? colors.folder : status === "synced" ? colors.secondary : colors.muted;

  const label = status === "syncing" ? "Syncing" : status === "synced" ? "Up to date" : "Saved data";

  return (
    <View style={styles.slot} pointerEvents="none">
      {status && (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)} style={styles.status}>
          <View style={styles.indicator}>
            {status === "syncing" ? (
              <ActivityIndicator size="small" color={color} />
            ) : status === "synced" ? (
              <SyncIcon width={16} height={16} color={color} />
            ) : (
              <SyncErrorIcon width={16} height={16} color={color} />
            )}

            <Text style={[sharedStyles.caption, { color }]}>{label}</Text>
          </View>

          {status === "syncing" && <Text style={sharedStyles.caption}>Editing paused</Text>}

          {status === "saved" && (
            <View style={styles.indicator}>
              <WarningIcon width={12} height={12} color={colors.danger} />
              <Text style={styles.error}>Editing disabled</Text>
            </View>
          )}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    width: 120,
    flexShrink: 0,
    alignItems: "flex-end",
    justifyContent: "center",
    marginLeft: "auto",
  },
  status: {
    alignItems: "flex-end",
    gap: 2,
  },
  indicator: {
    ...sharedStyles.row,
    gap: spacing.xs,
  },
  error: {
    ...sharedStyles.caption,
    color: colors.danger,
  },
});
