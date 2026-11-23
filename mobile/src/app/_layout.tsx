import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack, useGlobalSearchParams, usePathname, useRouter } from "expo-router";

import AddMenuHost from "@/components/navigation/AddMenuHost";

import { AuthProvider } from "@/context/AuthContext";
import { MenuProvider } from "@/context/MenuContext";

import { colors } from "@/theme/colors";

export default function RootLayout() {
  const pathname = usePathname();
  const router = useRouter();
  const { hasLink } = useGlobalSearchParams<{ hasLink?: string }>();

  const isInventoryScreen = pathname.startsWith("/inventories/");
  const isItemScreen = pathname.startsWith("/lists/") || isInventoryScreen;
  const isSpaceScreen = pathname.startsWith("/spaces/");

  const inventoryOptions = ["Add Item", hasLink === "1" ? "Unlink List" : "Link List"];

  const options = isInventoryScreen
    ? inventoryOptions
    : isItemScreen
      ? ["Add Item"]
      : isSpaceScreen
        ? ["New List", "New Inventory", "New Folder"]
        : pathname === "/spaces"
          ? ["New Space"]
          : ["Choose a Space"];

  const enabledOptions = isInventoryScreen
    ? inventoryOptions
    : isSpaceScreen
      ? ["New List", "New Inventory"]
      : isItemScreen
        ? ["Add Item"]
        : [];

  function handleAddOption(option: string) {
    if (option === "New List" && isSpaceScreen) {
      router.setParams({ create: "list" });
    } else if (option === "New Inventory" && isSpaceScreen) {
      router.setParams({ create: "inventory" });
    } else if (option === "Add Item" && isItemScreen) {
      router.setParams({ create: "item" });
    } else if (option === "Link List" && isInventoryScreen) {
      router.setParams({ create: "link" });
    } else if (option === "Unlink List" && isInventoryScreen) {
      router.setParams({ create: "unlink" });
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
