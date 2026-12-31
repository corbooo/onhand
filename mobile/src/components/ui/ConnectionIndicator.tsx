import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { SyncErrorIcon, SyncIcon } from "@/icons";
import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export type ConnectionIndicatorProps = {
  refreshing: boolean;
  refreshError: string | null;
  error: string | null;
  editingDisabled: boolean;
  ready: boolean;
};

export default function ConnectionIndicator({ refreshing, refreshError, error, editingDisabled, ready }: ConnectionIndicatorProps) {
  const { colors } = useTheme();
  const styles = useStyles();

  // A failed refresh can leave a usable cached copy. A failed initial load cannot.
  const failed = !!error;
  const cached = !failed && !!refreshError;
  const pending = !failed && !cached && (refreshing || !ready);
  const label = failed ? "Sync failed" : cached ? "Saved copy" : pending ? "Syncing" : "Up to date";
  const color = failed ? colors.danger : cached ? colors.folder : pending ? colors.muted : colors.secondary;

  const connected = !failed && !cached && !pending && !editingDisabled;
  const opacity = useSharedValue(1);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    opacity.value = 1;
    if (connected) opacity.value = withDelay(1000, withTiming(0, { duration: 220 }));
    return () => cancelAnimation(opacity);
  }, [connected, opacity]);

  return (
    <Animated.View style={[styles.badge, fade, failed && styles.failed, cached && styles.cached]} pointerEvents="none">
      <View style={styles.line}>
        <View style={styles.icon}>
          {failed || cached ? (
            <SyncErrorIcon width={16} height={16} color={color} />
          ) : pending ? (
            <ActivityIndicator size="small" color={color} />
          ) : (
            <SyncIcon width={16} height={16} color={color} />
          )}
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color }]}>
          {label}
        </Text>
      </View>
      {editingDisabled && (
        <Text style={[styles.detail, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          Editing disabled
        </Text>
      )}
    </Animated.View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    badge: {
      ...sharedStyles.center,
      width: 120,
      height: 44,
      flexShrink: 0,
      paddingHorizontal: spacing.sm,
      borderRadius: 17,
      backgroundColor: colors.spaceSurface,
    },
    line: { ...sharedStyles.row, justifyContent: "center", gap: spacing.xs },
    detail: { ...sharedStyles.caption, fontSize: 11, textAlign: "center" },
    icon: { ...sharedStyles.center, width: 20, height: 20 },
    label: { ...sharedStyles.caption, flexShrink: 1, fontWeight: "600" },
    cached: { backgroundColor: colors.folderSurface },
    failed: { backgroundColor: colors.dangerSurface },
  }),
);
