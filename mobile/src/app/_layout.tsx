import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import AddMenuHost from "@/components/navigation/AddMenuHost";

import { AuthProvider } from "@/context/AuthContext";
import { MenuProvider } from "@/context/MenuContext";
import { PinnedResourcesProvider } from "@/context/PinnedResourcesContext";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { RealtimeProvider } from "@/context/RealtimeContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={sharedStyles.screenRoot}>
      <AuthProvider>
        <RealtimeProvider>
          <PreferencesProvider>
            <PinnedResourcesProvider>
              <MenuProvider>
                <AddMenuHost>
                  <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
                </AddMenuHost>
              </MenuProvider>
            </PinnedResourcesProvider>
          </PreferencesProvider>
        </RealtimeProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
