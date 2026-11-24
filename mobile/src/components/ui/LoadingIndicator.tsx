import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";

import { colors } from "@/theme/colors";
import { layout, spacing } from "@/theme/tokens";

export default function LoadingIndicator() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    );

    animation.start();

    return () => animation.stop();
  }, [progress]);

  return (
    <View style={styles.container} accessible>
      {[colors.primary, colors.secondary, colors.primary].map((color, index) => {
        const start = index * 0.15;

        const translateY = progress.interpolate({
          inputRange: [start, start + 0.25, start + 0.5],
          outputRange: [0, -9, 0],
          extrapolate: "clamp",
        });

        return (
          <Animated.View
            key={index}
            style={[styles.dot, { backgroundColor: color, transform: [{ translateY }] }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: layout.touchTarget,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
