import { Text, View } from "react-native";
import { sharedStyles } from "@/theme/styles";

export default function SettingsScreen() {
  return (
    <View style={sharedStyles.screen}>
      <Text style={sharedStyles.title}>Settings</Text>
    </View>
  );
}
