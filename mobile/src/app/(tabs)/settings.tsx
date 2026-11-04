import { Text, View } from "react-native";
import { colors } from "@/theme/colors";

export default function SettingsScreen() {
  return (
    <View style={{ flex: 1, padding: 24, backgroundColor: colors.background }}>
      <Text style={{ fontSize: 30, fontWeight: "700", color: colors.text }}>
        Settings
      </Text>
    </View>
  );
}