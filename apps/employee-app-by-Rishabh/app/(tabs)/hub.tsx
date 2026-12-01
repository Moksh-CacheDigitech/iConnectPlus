import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { QuickAction } from "@/components/QuickAction";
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
import { Card, Screen } from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { colors, spacing } from "@/theme/colors";
import { text } from "@/theme/tokens";

/** Unified Hub icon accent — primary family only. */
const ICON = colors.primary;
const ICON_SIZE = 24;

/** HR services hub — leave, pay, rooms, and related workplace tools. */
export default function HubScreen() {
  const router = useRouter();
  const { me } = useAuth();

  return (
    <Screen
      scroll
      tabClearance
      animateEntrance={false}
      header={<AppHeader name={me?.display_name} title="Hub" />}
      contentStyle={styles.content}
    >
      <View style={styles.intro}>
        <Text style={styles.heading}>Workplace tools</Text>
        <Text style={styles.sub}>
          Leave, rooms, pay, and the rest of your day — one place.
        </Text>
      </View>

      <Card style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={text.sectionTitle}>Time & leave</Text>
        </View>
        <View style={styles.grid}>
          <QuickAction
            label="Apply Leave"
            icon={<IconCalendar size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/(tabs)/leave")}
          />
          <QuickAction
            label="Timesheet"
            icon={<IconClock size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/timesheet")}
          />
          <QuickAction
            label="Roster"
            icon={<IconCalendarRange size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/roster")}
          />
        </View>
      </Card>

      <Card style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={text.sectionTitle}>Pay & growth</Text>
        </View>
        <View style={styles.grid}>
          <QuickAction
            label="Payslip"
            icon={<IconWallet size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/(tabs)/payslips")}
          />
          <QuickAction
            label="Performance"
            icon={<IconChart size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/performance")}
          />
          <QuickAction
            label="Training"
            icon={<IconBookOpen size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/training")}
          />
          <QuickAction
            label="Documents"
            icon={<IconFileText size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/documents")}
          />
        </View>
      </Card>

      <Card style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={text.sectionTitle}>Workplace</Text>
        </View>
        <View style={styles.grid}>
          <QuickAction
            label="Meeting rooms"
            icon={<IconDoor size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/rooms")}
          />
          <QuickAction
            label="Policies"
            icon={<IconShield size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/compliance")}
          />
          <QuickAction
            label="Announcements"
            icon={<IconMegaphone size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/announcements")}
          />
          <QuickAction
            label="Help"
            icon={<IconHelp size={ICON_SIZE} color={ICON} />}
            onPress={() => router.push("/support")}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  intro: {
    gap: 6,
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  heading: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.6,
    lineHeight: 34,
    color: colors.onSurface,
  },
  sub: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
    maxWidth: 340,
  },
  section: {
    gap: 14,
    paddingVertical: 20,
  },
  sectionHead: {
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "nowrap",
    gap: 2,
  },
});
