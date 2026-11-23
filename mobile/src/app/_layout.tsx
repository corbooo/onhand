
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack, usePathname, useRouter } from "expo-router";

import AddMenuHost from "@/components/navigation/AddMenuHost";

import { AuthProvider } from "@/context/AuthContext";
import { MenuProvider } from "@/context/MenuContext";

import { colors } from "@/theme/colors";

export default function RootLayout() {
  const pathname = usePathname();
  const router = useRouter();

  const isInventoryScreen = pathname.startsWith("/inventories/");
  const isListScreen = pathname.startsWith("/lists/");
  const isSpaceScreen = pathname.startsWith("/spaces/");

  const options = isInventoryScreen
    ? []
    : isListScreen
      ? ["Add Item"]
      : isSpaceScreen
        ? ["New List", "New Inventory", "New Folder"]
        : pathname === "/spaces"
          ? ["New Space"]
          : ["Choose a Space"];

  const enabledOptions = isSpaceScreen
    ? ["New List", "New Inventory"]
    : isListScreen
      ? ["Add Item"]
      : [];

  function handleAddOption(option: string) {
    if (option === "New List" && isSpaceScreen) {
      router.setParams({ create: "list" });
    } else if (option === "New Inventory" && isSpaceScreen) {
      router.setParams({ create: "inventory" });
    } else if (option === "Add Item" && isListScreen) {
      router.setParams({ create: "item" });
    }
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <AuthProvider>
        <MenuProvider>
          <AddMenuHost options={options} enabledOptions={enabledOptions} onSelect={handleAddOption}>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.text,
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
