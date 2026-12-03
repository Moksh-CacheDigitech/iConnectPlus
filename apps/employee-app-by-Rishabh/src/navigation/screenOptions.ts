import { colors } from "@/theme/colors";

/** Shared push/pop motion for nested and root stacks (native). */
export const stackScreenOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: colors.background },
  animation: "slide_from_right" as const,
  animationDuration: 320,
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
};

/** Soft section swaps inside the tab bar. */
export const tabScreenOptions = {
  headerShown: false,
  // Subtle cross-fade between tabs (pill spring still owns the chrome motion).
  animation: "fade" as const,
  lazy: false,
  tabBarStyle: {
    position: "absolute" as const,
    backgroundColor: "transparent",
    borderTopWidth: 0,
    elevation: 0,
  },
};
