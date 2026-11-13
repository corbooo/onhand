import { useState } from "react";
import { useRouter, usePathname } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import MenuIcon from "@/assets/icons/menu.svg";
import HomeIcon from "@/assets/icons/home.svg"
import AddIcon from "@/assets/icons/add.svg";
import CloseIcon from "@/assets/icons/close.svg"
import SpacesIcon from "@/assets/icons/spaces.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import { colors } from "@/theme/colors";

export default function ExpandableMenu() {
    const [expanded, setExpanded] = useState(false);
    const router = useRouter();
    const pathname = usePathname();
    const insets = useSafeAreaInsets();

    function navigateTo(path: "/" | "/(tabs)/spaces" | "/(tabs)/settings") {
        router.navigate(path);
        setExpanded(false);
    }

    if (pathname === "/sign-in" || pathname.startsWith("/auth/")) {
        return null;
    }

    return (
    <View pointerEvents="box-none" style={[styles.container, { bottom: Math.max(insets.bottom, 16) }]}>
        <View
        style={[
            styles.menu,
            expanded ? styles.expandedMenu : styles.collapsedMenu,
        ]}
        >
        {expanded ? (
            <>
                <Pressable style={styles.action} onPress={() => navigateTo("/")} >
                    <HomeIcon width={22} height={22} color={colors.primary} />
                    <Text style={styles.label}>Home</Text>
                </Pressable>

                <Pressable style={styles.action} onPress={() => navigateTo("/(tabs)/spaces")}>
                    <SpacesIcon width={22} height={22} color={colors.secondary} />
                    <Text style={styles.label}>Spaces</Text>
                </Pressable>

                <Pressable style={styles.addButton} onPress={() => navigateTo("/(tabs)/spaces")} accessibilityRole="button" accessibilityLabel="Create a list">
                    <AddIcon width={24} height={24} color={colors.text} />
                </Pressable>

                <Pressable style={styles.action} onPress={() => navigateTo("/(tabs)/settings")}>
                    <SettingsIcon width={22} height={22} color={colors.text} />
                    <Text style={styles.label}>Settings</Text>
                </Pressable>
                <Pressable style={styles.action} onPress={() => setExpanded(false)} accessibilityRole="button" accessibilityLabel="Close menu">
                    <CloseIcon width={22} height={22} color={colors.muted} />
                    <Text style={styles.label}>Close</Text>
                </Pressable>
            </>
        ) : (
            <Pressable style={styles.toggle} onPress={() => setExpanded(true)} accessibilityRole="button" accessibilityLabel="Open menu">
            <MenuIcon color={colors.primary} width={22} height={22} />
            <Text style={styles.toggleText}>Menu</Text>
            </Pressable>
        )}
        </View>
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
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderRadius: 32,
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
});