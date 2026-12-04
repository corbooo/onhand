import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";

import EditIcon from "@/assets/icons/edit.svg";

import LoadingIndicator from "@/components/ui/LoadingIndicator";
import SpaceBackButton from "@/components/navigation/SpaceBackButton";
import SpacePeople from "@/components/spaces/SpacePeople";

import { useSpaces } from "@/features/spaces/hooks/useSpaces";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function ManageSpaceScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { spaces, loading, authLoading, error, userId } = useSpaces();

  const space = spaces.find((item) => item.id === spaceId);

  return (
    <SafeAreaView style={sharedStyles.screen}>
      <View style={sharedStyles.headerRow}>
        <SpaceBackButton />
        <Text style={sharedStyles.sectionTitle}>Manage Space</Text>
      </View>

      <ScrollView contentContainerStyle={sharedStyles.scrollContent}>
        {authLoading || loading ? (
          <LoadingIndicator />
        ) : error ? (
          <Text style={sharedStyles.errorText}>{error}</Text>
        ) : !userId || !space || space.is_personal ? (
          <Text style={sharedStyles.errorText}>Shared space unavailable.</Text>
        ) : (
          <View style={{ gap: spacing.md }}>
            <View style={[sharedStyles.card, { gap: spacing.md }]}>
              <Text style={sharedStyles.sectionLabel}>General</Text>

              <View style={[sharedStyles.row, { gap: spacing.md }]}>
                <EditIcon width={22} height={22} color={colors.secondary} />

                <View style={sharedStyles.itemDetails}>
                  <Text style={sharedStyles.itemTitle}>Space name</Text>
                  <Text style={sharedStyles.caption}>{space.name}</Text>
                </View>
              </View>
            </View>

            <SpacePeople
              key={`${userId}:${space.id}:${space.is_owner}`}
              spaceId={space.id}
              spaceName={space.name}
              userId={userId}
              isOwner={space.is_owner === true}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
