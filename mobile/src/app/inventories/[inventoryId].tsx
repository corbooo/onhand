import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";

import InventoryIcon from "@/assets/icons/inventory.svg";

import EmptyState from "@/components/ui/EmptyState";
import LoadingIndicator from "@/components/ui/LoadingIndicator";

import { useAuth } from "@/context/AuthContext";

import { apiGet } from "@/lib/api";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type InventoryItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  low_stock_threshold: number | null;
};

type InventoryDetail = {
  id: string;
  space_id: string;
  space_name: string;
  name: string;
  items: InventoryItem[];
};

export default function InventoryScreen() {
  const { inventoryId } = useLocalSearchParams<{ inventoryId: string }>();
  const { session, loading: authLoading } = useAuth();

  const [inventory, setInventory] = useState<InventoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userId = session?.user.id;

  useEffect(() => {
    let active = true;

    setInventory(null);
    setError(null);

    if (authLoading || !userId || !inventoryId) {
      setLoading(authLoading);
      return;
    }

    setLoading(true);

    apiGet<InventoryDetail>(`/inventories/${inventoryId}`)
      .then((data) => {
        if (active) setInventory(data);
      })
      .catch((error) => {
        if (active) {
          setError(error instanceof Error ? error.message : "Could not load inventory");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [inventoryId, userId, authLoading]);

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <Stack.Screen options={{ title: inventory?.name ?? "Inventory" }} />

      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <Text style={sharedStyles.subtitle}>{error}</Text>
      ) : !userId ? (
        <Text style={sharedStyles.subtitle}>Sign in to view this inventory.</Text>
      ) : !inventory ? (
        <Text style={sharedStyles.subtitle}>Inventory not found.</Text>
      ) : (
        <>
          <Text style={sharedStyles.subtitle}>{inventory.space_name}</Text>
          <Text style={sharedStyles.title}>{inventory.name}</Text>
          <Text style={sharedStyles.subtitle}>{inventory.items.length} items</Text>

          {inventory.items.length === 0 ? (
            <EmptyState title="Nothing here yet" hint="Add your first item" />
          ) : (
            <ScrollView>
              {inventory.items.map((item) => (
                <View key={item.id} style={sharedStyles.card}>
                  <Text style={sharedStyles.itemTitle}>{item.name}</Text>

                  {item.quantity !== null && (
                    <Text style={sharedStyles.subtitle}>
                      {item.quantity} {item.unit ?? ""}
                    </Text>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
        </>
      )}
    </SafeAreaView>
  );
}
