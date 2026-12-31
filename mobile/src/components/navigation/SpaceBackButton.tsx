import { Pressable, Text } from "react-native";
import { useRouter } from "expo-router";

import { BackIcon } from "@/icons";

import { useTheme } from "@/theme/styles";

type SpaceBackButtonProps = { spaceId?: string; onBack?: () => void };

export default function SpaceBackButton({ spaceId, onBack }: SpaceBackButtonProps) {
  const { colors, sharedStyles } = useTheme();

  const router = useRouter();

  function goBack() {
    if (spaceId) {
      router.dismissTo({ pathname: "/spaces/[spaceId]", params: { spaceId } });
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/spaces");
    }
  }

  return (
    <Pressable style={[sharedStyles.row, { height: 48, gap: 2 }]} onPress={onBack ?? goBack}>
      <BackIcon width={20} height={20} color={colors.secondary} />
      <Text style={sharedStyles.actionText}>Back</Text>
    </Pressable>
  );
}
