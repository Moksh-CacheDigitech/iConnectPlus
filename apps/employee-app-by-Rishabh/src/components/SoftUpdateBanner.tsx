import { Pressable, StyleSheet, Text, View } from "react-native";
import { IconDownload } from "@/components/icons";
import {
  openStoreOrReload,
  type ForceUpdateDecision,
} from "@/lib/force-update";
import { colors, radii, spacing } from "@/theme/colors";

type Props = {
  decision: ForceUpdateDecision;
  onDismiss: () => void;
};

/** Dismissible PWA / informational update prompt — does not block the app. */
export function SoftUpdateBanner({ decision, onDismiss }: Props) {
  const isWeb = decision.local.platform === "web";

  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={styles.row}>
        <IconDownload size={18} color={colors.primary} />
        <Text style={styles.text} numberOfLines={2}>
          {isWeb
            ? "A newer version of iConnect+ is available."
            : decision.message || "A newer version is available."}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void openStoreOrReload(decision);
          }}
          style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
        >
          <Text style={styles.btnText}>{isWeb ? "Refresh" : "Update"}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onDismiss}
          style={({ pressed }) => [styles.ghost, pressed && styles.pressed]}
        >
          <Text style={styles.ghostText}>Later</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.primaryFixed,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  text: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurface,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  btn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    cursor: "pointer",
  },
  btnText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  ghost: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    cursor: "pointer",
  },
  ghostText: {
    color: colors.onSurfaceVariant,
    fontSize: 13,
    fontWeight: "500",
  },
  pressed: {
    opacity: 0.85,
  },
});
