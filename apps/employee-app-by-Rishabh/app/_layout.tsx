import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { ForceUpdateScreen } from "@/components/ForceUpdateScreen";
import { SoftUpdateBanner } from "@/components/SoftUpdateBanner";
import { Stack } from "@/components/nav/Stack";
import { WebDeviceFrame } from "@/components/WebDeviceFrame";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { useEasUpdates } from "@/hooks/use-eas-updates";
import { useForceUpdate } from "@/hooks/use-force-update";
import { usePwa } from "@/hooks/use-pwa";
import { usePushRegistration } from "@/hooks/use-push-registration";
import { warmEssApi } from "@/lib/api-warmup";
import { stackScreenOptions } from "@/navigation/screenOptions";
import { colors } from "@/theme/colors";

export { ErrorBoundary } from "expo-router";

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status } = useAuth();
  const signedIn = status === "signedIn";
  const forceUpdate = useForceUpdate();
  // EAS Update (OTA) — JS/asset bundles after a production binary is installed.
  useEasUpdates();
  // Native Expo push (iOS / Android builds).
  usePushRegistration(signedIn);
  // Web: service worker + Web Push for Android Chrome PWA.
  usePwa(signedIn);

  useEffect(() => {
    // Start ESS API wake as soon as the shell mounts (before login).
    void warmEssApi();
  }, []);

  useEffect(() => {
    // Hide splash once auth is ready, or sooner if a force-update blocks the shell.
    if (status !== "loading" || forceUpdate.required) {
      SplashScreen.hideAsync();
    }
  }, [status, forceUpdate.required]);

  // Hard gate before tabs / auth screens — no dismiss for store builds.
  if (forceUpdate.required) {
    return (
      <>
        <StatusBar style="dark" />
        <ForceUpdateScreen decision={forceUpdate.decision} />
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="dark" />
      {forceUpdate.soft ? (
        <SoftUpdateBanner
          decision={forceUpdate.decision}
          onDismiss={forceUpdate.dismissSoft}
        />
      ) : null}
      <Stack screenOptions={stackScreenOptions}>
        <Stack.Screen name="index" options={{ animation: "fade" }} />
        <Stack.Screen name="splash" options={{ animation: "fade" }} />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="terms" />
        <Stack.Screen name="data-deletion" />
        <Stack.Screen name="lock" options={{ animation: "fade" }} />
        <Stack.Screen name="login" options={{ animation: "fade" }} />
        <Stack.Screen name="forgot-password" options={{ animation: "fade" }} />
        <Stack.Screen name="force-change-password" options={{ animation: "fade" }} />
        <Stack.Screen name="face-verify" options={{ animation: "fade" }} />
        <Stack.Screen name="approvals" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="announcements" />
        <Stack.Screen name="performance" />
        <Stack.Screen name="training" />
        <Stack.Screen name="timesheet" />
        <Stack.Screen name="roster" />
        <Stack.Screen name="offline" />
        <Stack.Screen name="separation" />
        <Stack.Screen name="documents" />
        <Stack.Screen name="compliance" />
        <Stack.Screen name="support" />
        <Stack.Screen name="rooms" />
        <Stack.Screen name="assets" />
        <Stack.Screen
          name="feed-profile/[employeeId]"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <WebDeviceFrame>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </WebDeviceFrame>
  );
}
