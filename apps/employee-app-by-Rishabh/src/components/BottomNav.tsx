import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import type { BottomTabBarProps } from "expo-router/tabs";
import {
  IconCalendar,
  IconFeed,
  IconFingerprint,
  IconHome,
  IconHub,
  IconTask,
  IconUser,
  IconWallet,
  type IconProps,
} from "@/components/icons";
import { colors } from "@/theme/colors";
import { NAV_HEIGHT } from "@/theme/tokens";

/** RN-web does not export useReducedMotion — match media safely. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return reduced;
}

const TAB_ORDER = ["feed", "task", "attendance", "hub", "profile"] as const;

/** Nested Hub destinations (hidden from the dock) highlight Hub while open. */
const TAB_PARENT: Record<string, (typeof TAB_ORDER)[number]> = {
  home: "hub",
  leave: "hub",
  payslips: "hub",
};

const ICONS: Record<string, (p: IconProps) => React.ReactElement> = {
  feed: IconFeed,
  attendance: IconFingerprint,
  task: IconTask,
  hub: IconHub,
  profile: IconUser,
  home: IconHome,
  leave: IconCalendar,
  payslips: IconWallet,
};

const LABELS: Record<string, string> = {
  feed: "Feed",
  attendance: "Attendance",
  task: "Task",
  hub: "Hub",
  profile: "Profile",
};

const ACTIVE = colors.primary;
const IDLE = "rgba(90,100,120,0.55)";
const TRACK_PAD_X = 4;
const INDICATOR_INSET = 4;

/**
 * Edge-to-edge sticky bottom tab bar (not a floating pill).
 * Absolutely positioned; scenes use tabClearance padding so content is never
 * covered. tabBarStyle.height=0 avoids an empty RN spacer above the bar.
 */
export function BottomNav({
  state,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const reduceMotion = usePrefersReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const settledIndex = useRef(-1);

  const visibleRoutes = useMemo(
    () =>
      TAB_ORDER.map((name) =>
        state.routes.find((route) => route.name === name),
      ).filter((route): route is (typeof state.routes)[number] => Boolean(route)),
    [state.routes],
  );

  const activeRoute = state.routes[state.index];
  const rawActiveName = activeRoute?.name ?? visibleRoutes[0]?.name;
  const activeName = TAB_PARENT[rawActiveName ?? ""] ?? rawActiveName;
  const activeIndex = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.name === activeName),
  );
  const slotCount = Math.max(1, visibleRoutes.length);
  const slotWidth =
    trackWidth > 0 ? (trackWidth - TRACK_PAD_X * 2) / slotCount : 0;
  const indicatorWidth = Math.max(0, slotWidth - INDICATOR_INSET * 2);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = TRACK_PAD_X + activeIndex * slotWidth + INDICATOR_INSET;
    if (reduceMotion) {
      indicatorX.setValue(target);
      settledIndex.current = activeIndex;
      return;
    }
    if (settledIndex.current < 0) {
      indicatorX.setValue(target);
      settledIndex.current = activeIndex;
      return;
    }
    if (settledIndex.current === activeIndex) {
      indicatorX.setValue(target);
      return;
    }
    settledIndex.current = activeIndex;
    Animated.spring(indicatorX, {
      toValue: target,
      useNativeDriver: true,
      friction: 8,
      tension: 140,
      overshootClamping: true,
      restDisplacementThreshold: 0.2,
      restSpeedThreshold: 0.2,
    }).start();
  }, [activeIndex, indicatorX, reduceMotion, slotWidth]);

  function onTrackLayout(event: LayoutChangeEvent) {
    const w = event.nativeEvent.layout.width;
    setTrackWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { paddingBottom: Math.max(0, insets.bottom) },
      ]}
    >
      <View
        style={styles.track}
        accessibilityRole="tablist"
        onLayout={onTrackLayout}
      >
        {indicatorWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicator,
              {
                width: indicatorWidth,
                transform: [{ translateX: indicatorX }],
              },
            ]}
          />
        ) : null}

        {visibleRoutes.map((route) => {
          const Icon = ICONS[route.name];
          if (!Icon) return null;

          const focused = route.key === activeRoute?.key;
          const color = focused ? ACTIVE : IDLE;

          function onPress() {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          }

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={LABELS[route.name]}
              onPress={onPress}
              style={({ pressed }) => [
                styles.tab,
                pressed ? styles.tabPressed : null,
              ]}
            >
              <View style={styles.iconWell}>
                <Icon size={24} color={color} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    backgroundColor: colors.surfaceLowest,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(200,206,220,0.85)",
    zIndex: 50,
  },
  track: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    height: NAV_HEIGHT,
    paddingHorizontal: TRACK_PAD_X,
  },
  indicator: {
    position: "absolute",
    top: INDICATOR_INSET,
    bottom: INDICATOR_INSET,
    left: 0,
    borderRadius: 14,
    backgroundColor: colors.primaryMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(11,87,208,0.14)",
    zIndex: 0,
  },
  tab: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
    ...Platform.select({
      web: {
        cursor: "pointer",
        transitionProperty: "opacity",
        transitionDuration: "150ms",
      } as object,
      default: {},
    }),
  },
  tabPressed: {
    opacity: 0.72,
  },
  iconWell: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
});
