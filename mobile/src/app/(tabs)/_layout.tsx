import { Tabs } from "expo-router";
import { colors } from "@/theme/colors";

import HomeIcon from "@/assets/icons/home.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";
import SettingsIcon from "@/assets/icons/settings.svg";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 0,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused, size }) => (
            <HomeIcon width={size} height={size} opacity={focused ? 1 : 0.55}/>
          ),
        }}
      />

      <Tabs.Screen
        name="spaces"
        options={{
          title: "Spaces",
          tabBarIcon: ({ focused, size }) => (
            <SpacesIcon width={size} height={size} opacity={focused ? 1 : 0.55}/>
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused, size }) => (
            <SettingsIcon width={size} height={size} opacity={focused ? 1 : 0.55}/>
          ),
        }}
      />
    </Tabs>
  );
}