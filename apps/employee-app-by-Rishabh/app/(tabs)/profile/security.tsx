import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SubHeader } from "@/components/AppHeader";
import { IconFingerprint } from "@/components/icons";
import { Card, ErrorBox, ListRow, Screen } from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import {
  authenticateWithBiometrics,
  getBiometricCapability,
  isBiometricUnlockEnabled,
  setBiometricUnlockEnabled,
} from "@/lib/biometric";
import { ApiClientError } from "@/services/api-client";
import { essService } from "@/services/ess-service";
import type { EssFaceStatus, EssKyc } from "@/types/api";
import { colors, radii } from "@/theme/colors";

export default function SecurityScreen() {
  const router = useRouter();
  const { me } = useAuth();
  const [kyc, setKyc] = useState<EssKyc | null>(null);
  const [face, setFace] = useState<EssFaceStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioLabel, setBioLabel] = useState("Biometrics");
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);

  useEffect(() => {
    Promise.all([essService.kyc(), essService.faceStatus()])
      .then(([k, f]) => {
        setKyc(k.data);
        setFace(f.data);
      })
      .catch((err) =>
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Failed to load security",
        ),
      );

    void (async () => {
      const cap = await getBiometricCapability();
      setBioLabel(cap.label);
      setBioAvailable(cap.available);
      setBioEnabled(await isBiometricUnlockEnabled());
    })();
  }, []);

  async function onToggleBiometric(next: boolean) {
    setBioBusy(true);
    setError(null);
    try {
      if (next) {
        if (!bioAvailable) {
          setError(
            Platform.OS === "web"
              ? "Device unlock is not available on web."
              : `Set up a fingerprint, Face ID, or screen lock (PIN / pattern) in system settings first.`,
          );
          return;
        }
        const ok = await authenticateWithBiometrics(
          `Enable ${bioLabel} unlock`,
        );
        if (!ok) {
          setError("Could not verify fingerprint, Face ID, or screen lock.");
          return;
        }
      }
      await setBiometricUnlockEnabled(next);
      setBioEnabled(next);
    } catch {
      setError("Failed to update device unlock.");
    } finally {
      setBioBusy(false);
    }
  }

  return (
    <Screen
      scroll
      tabClearance
      header={<SubHeader title="Security & KYC" />}
      contentStyle={styles.content}
    >
      {error ? <ErrorBox>{error}</ErrorBox> : null}

      <Text style={styles.section}>App unlock</Text>
      <Card style={styles.toggleCard}>
        <View style={styles.toggleRow}>
          <View style={[styles.bioIcon, bioEnabled ? styles.bioIconOn : null]}>
            <IconFingerprint
              size={20}
              color={bioEnabled ? colors.primary : colors.onSurfaceVariant}
            />
          </View>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleTitle}>Unlock with {bioLabel}</Text>
            <Text style={styles.toggleHint}>
              {bioAvailable
                ? "Require fingerprint, Face ID, or screen lock when reopening the app"
                : Platform.OS === "web"
                  ? "Available on the iOS / Android app only"
                  : "Set up biometrics or a screen lock in system settings"}
            </Text>
          </View>
          <Switch
            value={bioEnabled}
            disabled={bioBusy || (!bioAvailable && !bioEnabled)}
            onValueChange={(v) => void onToggleBiometric(v)}
            trackColor={{
              false: colors.outlineVariant,
              true: colors.primary,
            }}
            thumbColor="#ffffff"
            ios_backgroundColor={colors.outlineVariant}
          />
        </View>
      </Card>

      <Text style={styles.section}>App password</Text>
      <Card style={styles.linkCard}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/(tabs)/profile/change-password")}
          style={({ pressed }) => [
            styles.linkRow,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.linkTitle}>Change password</Text>
          <Text style={styles.linkHint}>Update while signed in</Text>
        </Pressable>
        <View style={styles.linkDivider} />
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/forgot-password",
              params: me?.email ? { email: me.email } : undefined,
            })
          }
          style={({ pressed }) => [
            styles.linkRow,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.linkTitle}>Forgot / reset with email OTP</Text>
          <Text style={styles.linkHint}>
            Secure code by email — app password only
          </Text>
        </Pressable>
      </Card>

      <Text style={styles.section}>KYC</Text>
      <Card style={{ paddingHorizontal: 0, paddingVertical: 0 }}>
        <ListRow title="Aadhaar" subtitle={kyc?.aadhaar_number ?? "-"} />
        <ListRow title="PAN" subtitle={kyc?.pan_number ?? "-"} />
        <ListRow title="UAN" subtitle={kyc?.uan_number ?? "-"} />
      </Card>
      <Text style={styles.section}>Face unlock</Text>
      <Card style={{ paddingHorizontal: 0, paddingVertical: 0 }}>
        <ListRow title="Enrolled" subtitle={face?.enrolled ? "Yes" : "No"} />
        <ListRow title="Enabled" subtitle={face?.enabled ? "Yes" : "No"} />
        <ListRow
          title="Required at login"
          subtitle={face?.verification_required ? "Yes" : "No"}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 12, gap: 12 },
  section: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  toggleCard: { paddingVertical: 14 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bioIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceLow,
  },
  bioIconOn: { backgroundColor: colors.primaryMuted },
  toggleCopy: { flex: 1, gap: 2 },
  toggleTitle: { fontSize: 15, fontWeight: "600", color: colors.onSurface },
  toggleHint: { fontSize: 12, lineHeight: 16, color: colors.onSurfaceVariant },
  linkCard: { paddingHorizontal: 0, paddingVertical: 0 },
  linkRow: { paddingHorizontal: 16, paddingVertical: 14, gap: 2 },
  linkDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(200,206,220,0.55)",
    marginHorizontal: 16,
  },
  linkTitle: { fontSize: 15, fontWeight: "600", color: colors.onSurface },
  linkHint: { fontSize: 12, color: colors.onSurfaceVariant },
  pressed: { opacity: 0.72 },
});
