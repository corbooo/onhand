import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { createThemedStyles } from "@/theme/styles";

export default function LoadingIndicator() {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const phase = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    phase.value = withRepeat(withTiming(360, { duration: 1050, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(phase);
  }, [phase, reduced]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${phase.value}deg` }] }));

  return (
    <Animated.View entering={reduced ? undefined : FadeIn.delay(120).duration(140)} style={styles.container}>
      <View style={[styles.ring, styles.track]} />
      <Animated.View style={[styles.ring, styles.arcs, spin]} />
    </Animated.View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    container: { ...sharedStyles.center, flex: 1, minHeight: 112 },
    ring: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
    track: { borderColor: colors.border },
    arcs: { position: "absolute", borderColor: "transparent", borderTopColor: colors.primary, borderBottomColor: colors.secondary },
  }),
);
