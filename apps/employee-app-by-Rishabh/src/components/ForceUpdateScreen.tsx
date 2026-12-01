import { StyleSheet, Text, View } from "react-native";
import { BrandMark } from "@/components/brand-mark";
import { IconDownload } from "@/components/icons";
import { Button } from "@/components/ui";
import {
  openStoreOrReload,
  type ForceUpdateDecision,
} from "@/lib/force-update";
import { colors, radii, spacing } from "@/theme/colors";

type Props = {
  decision: ForceUpdateDecision;
};

/**
 * Non-dismissible blocking gate for store builds (and optional forced web).
 */
export function ForceUpdateScreen({ decision }: Props) {
  const isWeb = decision.local.platform === "web";
  const cta = isWeb ? "Refresh to update" : "Update from store";

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <View style={styles.card}>
        <View style={styles.iconWell}>
          <IconDownload size={28} color={colors.primary} />
        </View>
        <BrandMark size={56} style={styles.logo} />
        <Text style={styles.title}>Update required</Text>
        <Text style={styles.body}>
          {decision.message || "Please update the app to continue."}
        </Text>
        {!isWeb ? (
          <Text style={styles.meta}>
            Installed {decision.local.version}
            {decision.local.build ? ` (${decision.local.build})` : ""}
            {decision.policy?.latest_version
              ? ` · Latest ${decision.policy.latest_version}`
              : ""}
          </Text>
        ) : null}
        <Button
          title={cta}
          icon={<IconDownload size={18} color={colors.onPrimary} />}
          onPress={() => {
            void openStoreOrReload(decision);
          }}
          style={styles.cta}
        />
        {!isWeb ? (
          <Text style={styles.hint}>
            This version can no longer be used. Install the update from the{" "}
            {decision.local.platform === "ios" ? "App Store" : "Play Store"}{" "}
            to continue.
          </Text>
        ) : (
          <Text style={styles.hint}>
            Reload this page to load the latest web build.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
  },
  iconWell: {
    width: 56,
    height: 56,
    borderRadius: radii.sm,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    marginTop: spacing.xs,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: colors.onSurface,
    textAlign: "center",
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  meta: {
    fontSize: 13,
    color: colors.outline,
    textAlign: "center",
  },
  cta: {
    alignSelf: "stretch",
    marginTop: spacing.sm,
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.outline,
    textAlign: "center",
  },
});
