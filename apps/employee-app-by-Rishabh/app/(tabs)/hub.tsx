import type { ReactElement } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import {
  IconBookOpen,
  IconCalendar,
  IconCalendarRange,
  IconChart,
  IconClock,
  IconDoor,
  IconFileText,
  IconHelp,
  IconMegaphone,
  IconShield,
  IconWallet,
} from "@/components/icons";
import { Screen } from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { colors, spacing } from "@/theme/colors";

type MenuIcon = (props: { size?: number; color?: string }) => ReactElement;

type ServiceItem = {
  label: string;
  href: Href;
  Icon: MenuIcon;
};

type ServiceSection = {
  title: string;
  hint: string;
  items: ServiceItem[];
};

const SECTIONS: ServiceSection[] = [
  {
    title: "Time & leave",
    hint: "Schedules and time away",
    items: [
      { label: "Apply Leave", href: "/(tabs)/leave", Icon: IconCalendar },
      { label: "Timesheet", href: "/timesheet", Icon: IconClock },
      { label: "Roster", href: "/roster", Icon: IconCalendarRange },
    ],
  },
  {
    title: "Pay & growth",
    hint: "Compensation and development",
    items: [
      { label: "Payslip", href: "/(tabs)/payslips", Icon: IconWallet },
      { label: "Performance", href: "/performance", Icon: IconChart },
      { label: "Training", href: "/training", Icon: IconBookOpen },
      { label: "Documents", href: "/documents", Icon: IconFileText },
    ],
  },
  {
    title: "Workplace",
    hint: "Day-to-day office tools",
    items: [
      { label: "Meeting rooms", href: "/rooms", Icon: IconDoor },
      { label: "Policies", href: "/compliance", Icon: IconShield },
      { label: "Announcements", href: "/announcements", Icon: IconMegaphone },
      { label: "Help", href: "/support", Icon: IconHelp },
    ],
  },
];

/** HR services hub — leave, pay, rooms, and related workplace tools. */
export default function HubScreen() {
  const router = useRouter();
  const { me } = useAuth();

  return (
    <Screen
      animateEntrance={false}
      header={
        <AppHeader
          name={me?.display_name}
          title="Services Hub"
          showAvatar={false}
        />
      }
      contentStyle={styles.content}
    >
      {SECTIONS.map((section) => (
        <View key={section.title} style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.sectionAccent} />
            <View style={styles.sectionCopy}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionHint}>{section.hint}</Text>
            </View>
          </View>

          <View style={styles.grid}>
            {section.items.map((item) => {
              const Icon = item.Icon;
              return (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => router.push(item.href)}
                  style={({ pressed }) => [
                    styles.service,
                    pressed ? styles.servicePressed : null,
                  ]}
                >
                  <View style={styles.iconWell}>
                    <Icon size={26} color={colors.primary} />
                  </View>
                  <Text style={styles.serviceLabel} numberOfLines={2}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingTop: spacing.sm,
    justifyContent: "space-between",
    gap: 12,
  },
  section: {
    flex: 1,
    minHeight: 0,
    gap: 12,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(200,206,220,0.5)",
    borderCurve: "continuous",
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 2,
    flexShrink: 0,
  },
  sectionAccent: {
    width: 3,
    marginTop: 3,
    height: 36,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  sectionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
    lineHeight: 20,
    color: colors.onSurface,
  },
  sectionHint: {
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 17,
    color: colors.onSurfaceVariant,
  },
  grid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignContent: "center",
    marginHorizontal: -4,
  },
  service: {
    width: "25%",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 8,
    ...Platform.select({
      web: {
        cursor: "pointer",
        transitionProperty: "opacity, transform",
        transitionDuration: "150ms",
      } as object,
      default: {},
    }),
  },
  servicePressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  iconWell: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(11,87,208,0.12)",
    borderCurve: "continuous",
  },
  serviceLabel: {
    width: "100%",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 15,
    letterSpacing: -0.05,
    textAlign: "center",
    color: colors.onSurface,
  },
});
