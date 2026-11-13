import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, usePathname } from "expo-router";

import MenuIcon from "@/assets/icons/menu.svg";
import HomeIcon from "@/assets/icons/home.svg"
import AddIcon from "@/assets/icons/add.svg";
import CloseIcon from "@/assets/icons/close.svg"
import SpacesIcon from "@/assets/icons/spaces.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import { colors } from "@/theme/colors";

type ExpandableMenuProps = {
    onCreate: () => void;
}

export default function ExpandableMenu({onCreate}: ExpandableMenuProps) {
    const [expanded, setExpanded] = useState(false);
    const router = useRouter();
    const pathname = usePathname();
    const insets = useSafeAreaInsets();

    const { width: screenWidth } = useWindowDimensions();
    const progress = useRef(new Animated.Value(0)).current;

    const menuWidth = progress.interpolate({ inputRange: [0, 1], outputRange: [120, Math.min(screenWidth * 0.88, 360)] });
    const menuHeight = progress.interpolate({ inputRange: [0, 1], outputRange: [52, 68] });
    const menuBorder = progress.interpolate({ inputRange: [0, 1], outputRange: [colors.borderWarm, colors.borderCool] });
    const collapsedOpacity = progress.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: "clamp" });
    const expandedOpacity = progress.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: "clamp" });

    useEffect(() => {
        Animated.spring(progress, {
            toValue: expanded ? 1 : 0,
            stiffness: 220,
            damping: 24,
            mass: 1,
            useNativeDriver: false,
        }).start();
    }, [expanded, progress]);

    function navigateTo(path: "/" | "/(tabs)/spaces" | "/(tabs)/settings") {
        router.navigate(path);
        setExpanded(false);
    }

    if (pathname === "/sign-in" || pathname.startsWith("/auth/")) {
        return null;
    }

    return (
        <View pointerEvents="box-none" style={[ styles.container, { bottom: Math.max(insets.bottom, 16) } ]} >
            <Animated.View style={[styles.menu,{ width: menuWidth, height: menuHeight, borderColor: menuBorder }]}>
                {/* Collapsed Menu */}
                <Animated.View pointerEvents={expanded ? "none" : "auto"} style={[ StyleSheet.absoluteFill, styles.centered, { opacity: collapsedOpacity } ]}>
                    <Pressable style={styles.toggle} onPress={() => setExpanded(true)} accessibilityRole="button" accessibilityLabel="Open menu">
                        <MenuIcon width={22} height={22} color={colors.primary} />
                        <Text style={styles.toggleText}>Menu</Text>
                    </Pressable>
                </Animated.View>

                {/* Expanded Navigation */}
                <Animated.View pointerEvents={expanded ? "auto" : "none"} style={[ StyleSheet.absoluteFill, styles.actionsRow, { opacity: expandedOpacity } ]}>
                    <Pressable style={styles.action} onPress={() => navigateTo("/")} accessibilityRole="button" accessibilityLabel="Home">
                        <HomeIcon width={22} height={22} color={colors.primary} />
                        <Text style={styles.label}>Home</Text>
                    </Pressable>

                    <Pressable style={styles.action} onPress={() => navigateTo("/(tabs)/spaces")} accessibilityRole="button" accessibilityLabel="Spaces">
                        <SpacesIcon width={22} height={22} color={colors.secondary} />
                        <Text style={styles.label}>Spaces</Text>
                    </Pressable>

                    <Pressable style={styles.addButton} onPress={onCreate} accessibilityRole="button" accessibilityLabel="Open creation menu">
                        <AddIcon width={24} height={24} color={colors.text} />
                    </Pressable>

                    <Pressable style={styles.action} onPress={() => navigateTo("/(tabs)/settings")} accessibilityRole="button" accessibilityLabel="Settings">
                        <SettingsIcon width={22} height={22} color={colors.text} />
                        <Text style={styles.label}>Settings</Text>
                    </Pressable>

                    <Pressable style={styles.action} onPress={() => setExpanded(false)} accessibilityRole="button" accessibilityLabel="Close menu">
                        <CloseIcon width={22} height={22} color={colors.muted} />
                        <Text style={styles.label}>Close</Text>
                    </Pressable>
                </Animated.View>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: "absolute",
        left: 0,
        right: 0,
        alignItems: "center",
    },
    menu: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderRadius: 32,
        overflow: "hidden",
    },
    collapsedMenu: {
        borderColor: colors.borderWarm,
        paddingHorizontal: 20,
        paddingVertical: 13,
    },
    expandedMenu: {
        width: "88%",
        maxWidth: 360,
        justifyContent: "space-around",
        borderColor: colors.borderCool,
        paddingHorizontal: 8,
        paddingVertical: 8,
    },
    action: {
        flex: 1,
        minWidth: 0,
        alignItems: "center",
        gap: 5,
        paddingVertical: 4,
    },
    toggle: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    toggleText: {
        fontSize: 15,
        fontWeight: "600",
        color: colors.text,
    },
    addButton: {
        width: 42,
        height: 42,
        borderRadius: 16,
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
    },
    addText: {
        color: "#ffffff",
        fontSize: 28,
        fontWeight: "300",
        lineHeight: 32,
    },
    label: {
        fontSize: 9,
        color: colors.text,
    },
    centered: {
        alignItems: "center",
        justifyContent: "center",
    },
    actionsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        paddingHorizontal: 8,
    },
});