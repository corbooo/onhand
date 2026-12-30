import { useReducedMotion } from "react-native-reanimated";
import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import AddMenuHost from "@/components/navigation/AddMenuHost";

import { AuthProvider } from "@/context/AuthContext";
import { MenuProvider } from "@/context/MenuContext";
import { PinnedResourcesProvider } from "@/context/PinnedResourcesContext";
import { StatusBar } from "expo-status-bar";
import { PreferencesProvider, usePreferences } from "@/context/PreferencesContext";
import { RealtimeProvider } from "@/context/RealtimeContext";

import { useTheme } from "@/theme/styles";

export default function RootLayout() {
  return (
    <PreferencesProvider>
      <Navigation />
    </PreferencesProvider>
  );
}

function Navigation() {
  const { colors, sharedStyles } = useTheme();

  const reduced = useReducedMotion();
  const { mode } = usePreferences();
  return (
    <GestureHandlerRootView style={sharedStyles.screenRoot}>
      <AuthProvider>
        <RealtimeProvider>
          <StatusBar style={mode === "dark" ? "light" : "dark"} />
          <PinnedResourcesProvider>
            <MenuProvider>
              <AddMenuHost>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    animation: reduced ? "none" : "default",
                    contentStyle: { backgroundColor: colors.background },
                  }}
                />
              </AddMenuHost>
            </MenuProvider>
          </PinnedResourcesProvider>
        </RealtimeProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
