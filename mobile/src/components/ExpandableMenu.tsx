import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter } from "expo-router";

import HomeIcon from "@/assets/icons/home.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import MenuIcon from "@/assets/icons/menu.svg";
import AddIcon from "@/assets/icons/add.svg";
import { colors } from "@/theme/colors";

type ExpandableMenuProps = {
    onAdd: () => void;
};

const BUTTON_SIZE = 52;
const ADD_SIZE = BUTTON_SIZE + 10;
const DOCK_GAP = 10;

const destinations = [
    { id: "home", path: "/", Icon: HomeIcon, color: colors.primary },
    { id: "spaces", path: "/spaces", Icon: SpacesIcon, color: colors.secondary },
    { id: "settings", path: "/settings", Icon: SettingsIcon, color: colors.text },
] as const;

export default function ExpandableMenu({ onAdd }: ExpandableMenuProps) {
    const [expanded, setExpanded] = useState(false);
    const progress = useRef(new Animated.Value(0)).current;

    const pathname = usePathname();
    const router = useRouter();
    const insets = useSafeAreaInsets();

    const current = destinations.find((destination) => destination.path === pathname);
    const canAdd = pathname === "/spaces" || pathname.startsWith("/spaces/") || pathname.startsWith("/lists/");

    const navigationWidth = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [current ? BUTTON_SIZE : 0, destinations.length * BUTTON_SIZE],
    });

    const inactiveOpacity = progress.interpolate({
        inputRange: [0, 0.3, 1],
        outputRange: [0, 0, 1],
    });

    useEffect(() => { setExpanded(false); }, [pathname]);

    useEffect(() => {
        Animated.spring(progress, {
            toValue: expanded ? 1 : 0,
            stiffness: 220,
            damping: 24,
            mass: 1,
            useNativeDriver: false,
        }).start();
    }, [expanded, progress]);

    if (pathname === "/sign-in" || pathname.startsWith("/auth/")) {
        return null;
    }

    return (
        <View pointerEvents="box-none" style={[styles.container, { bottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.dock}>
                <View style={styles.menu}>
                    <Animated.View style={[styles.navigation, { width: navigationWidth }]}>
                        {destinations.map((destination, index) => {
                            const Icon = destination.Icon;
                            const active = current?.id === destination.id;

                            const translateX = active ? progress.interpolate({inputRange: [0, 1], outputRange: [0, index * BUTTON_SIZE]}) : index * BUTTON_SIZE;

                            return (
                            <Animated.View key={destination.id} pointerEvents={expanded || active ? "auto" : "none"} style={[styles.navigationItem, { opacity: active ? 1 : inactiveOpacity, transform: [{ translateX }] }]}>
                                <Pressable style={styles.button} accessibilityRole="button" accessibilityLabel={destination.id} onPress={() => { setExpanded(false); router.navigate(destination.path); }}>
                                    <Icon width={23} height={23} color={active ? destination.color : colors.muted}/>
                                </Pressable>
                            </Animated.View>
                            );
                        })}
                    </Animated.View>

                    <Pressable style={styles.button} accessibilityRole="button" accessibilityLabel={expanded ? "Close navigation" : "Open navigation"} accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)}>
                        <MenuIcon width={23} height={23} color={colors.text} />
                    </Pressable>
                </View>    

                {canAdd && (
                    <Pressable style={styles.addBubble} accessibilityRole="button" accessibilityLabel="Add" onPress={() => { setExpanded(false); onAdd(); }}>
                        <AddIcon width={24} height={24} color={colors.primary} />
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
        padding: 4,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 32,
        overflow: "hidden",
    },
    navigation: {
        height: BUTTON_SIZE,
        overflow: "hidden",
    },
    navigationItem: {
        position: "absolute",
        left: 0,
        top: 0,
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
    },
    button: {
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
        alignItems: "center",
        justifyContent: "center",
    },
    dock: {
        flexDirection: "row",
        alignItems: "center",
        gap: DOCK_GAP,
    },
    addBubble: {
        width: ADD_SIZE,
        height: ADD_SIZE,
        borderRadius: ADD_SIZE / 2,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.borderWarm,
        alignItems: "center",
        justifyContent: "center",
    },
});