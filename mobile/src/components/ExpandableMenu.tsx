import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import MenuIcon from "@/assets/icons/menu.svg";
import HomeIcon from "@/assets/icons/home.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import { colors } from "@/theme/colors";

export default function ExpandableMenu() {
    const [expanded, setExpanded] = useState(false);
    const router = useRouter();
    const insets = useSafeAreaInsets();

    function navigateTo(path: "/" | "/(tabs)/spaces" | "/(tabs)/settings") {
        router.navigate(path);
        setExpanded(false);
    }

    return (
        <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.menu}>
                {expanded && (
                    <>
                        <Pressable style={styles.action} onPress={() => navigateTo("/")}>
                            <HomeIcon width={24} height={24}/>
                            <Text style={styles.label}>Home</Text>
                        </Pressable>

                        <Pressable style={styles.action} onPress={() => navigateTo("/(tabs)/spaces")}>
                            <SpacesIcon width={24} height={24}/>
                            <Text style={styles.label}>Spaces</Text>
                        </Pressable>
                        
                        <Pressable style={styles.action} onPress={() => navigateTo("/(tabs)/settings")}>
                            <SettingsIcon width={24} height={24}/>
                            <Text style={styles.label}>Settings</Text>
                        </Pressable>
                    </>
                )}

                <Pressable style={styles.toggle} onPress={() => setExpanded(!expanded)} accessibilityRole="button" accessibilityLabel={expanded ? "Close Menu" : "Open Menu"}>
                    <MenuIcon width={28} height={28}/>
                </Pressable>
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingTop: 8,
    backgroundColor: colors.background,
  },
  menu: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 12,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  action: {
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 4,
  },
  label: {
    fontSize: 11,
    color: colors.text,
  },
  toggle: {
    padding: 10,
    borderRadius: 18,
    backgroundColor: colors.background,
  },
});