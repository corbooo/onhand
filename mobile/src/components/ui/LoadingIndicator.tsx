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

import OnHandLogo from "@/assets/images/logo.svg";
import { createThemedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function LoadingIndicator() {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const phase = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    phase.value = withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(phase);
  }, [phase, reduced]);

  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + phase.value * 0.055 }] }));
  const glide = useAnimatedStyle(() => ({ transform: [{ translateX: reduced ? 0 : (phase.value - 0.5) * 40 }] }));

  return (
    <Animated.View entering={reduced ? undefined : FadeIn.delay(120).duration(140)} style={styles.container}>
      <Animated.View style={logoStyle}>
        <OnHandLogo width={48} height={48} />
      </Animated.View>
      <View style={styles.track}>
        <Animated.View style={[styles.bar, glide]} />
      </View>
    </Animated.View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    container: { ...sharedStyles.center, flex: 1, minHeight: 112, gap: spacing.sm },
    track: { ...sharedStyles.center, width: 60, height: 3, borderRadius: 2, backgroundColor: colors.border },
    bar: { width: 20, height: 3, borderRadius: 2, backgroundColor: colors.secondary },
  }),
);
