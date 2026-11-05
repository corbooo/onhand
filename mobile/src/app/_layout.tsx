import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ListItemsProvider } from "@/context/ListItemsContext";
import { colors } from "@/theme/colors";

export default function RootLayout() {
  return (
    <ListItemsProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="lists/[listId]" />
      </Stack>

      <StatusBar style="light" />
    </ListItemsProvider>
  );
}