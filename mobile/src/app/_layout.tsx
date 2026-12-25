import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import AddMenuHost from "@/components/navigation/AddMenuHost";

import { AuthProvider } from "@/context/AuthContext";
import { MenuProvider } from "@/context/MenuContext";
import { RealtimeProvider } from "@/context/RealtimeContext";
import { PinnedResourcesProvider } from "@/context/PinnedResourcesContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={sharedStyles.screenRoot}>
      <AuthProvider>
        <RealtimeProvider>
          <PinnedResourcesProvider>
            <MenuProvider>
              <AddMenuHost>
                <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
              </AddMenuHost>
            </MenuProvider>
          </PinnedResourcesProvider>
        </RealtimeProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
