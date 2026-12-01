import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import AddMenuHost from "@/components/navigation/AddMenuHost";

import { AuthProvider } from "@/context/AuthContext";
import { MenuProvider } from "@/context/MenuContext";

import { colors } from "@/theme/colors";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <AuthProvider>
        <MenuProvider>
          <AddMenuHost>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.text,
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="lists/[listId]" />
            </Stack>
          </AddMenuHost>
        </MenuProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
