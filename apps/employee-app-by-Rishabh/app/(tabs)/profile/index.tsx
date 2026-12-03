import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import {
  IconBriefcase,
  IconChevronRight,
  IconEdit,
  IconFingerprint,
  IconLogout,
  IconMail,
  IconPhone,
  IconUser,
} from "@/components/icons";
import { FaceMatchLab } from "@/components/profile/FaceMatchLab";
import {
  SelfieCaptureModal,
  type SelfieCapturePayload,
} from "@/components/profile/SelfieCaptureModal";
import { isReviewDemoUser } from "@/lib/review-demo";
import {
  AlertBox,
  AppModal,
  Avatar,
  Button,
  Card,
  ErrorBox,
  FieldRow,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import {
  authenticateWithBiometrics,
  getBiometricCapability,
  isBiometricUnlockEnabled,
  setBiometricUnlockEnabled,
} from "@/lib/biometric";
import { resolveFeedMediaUri } from "@/lib/feed-media";
import { ApiClientError } from "@/services/api-client";
import { essService } from "@/services/ess-service";
import { colors } from "@/theme/colors";
import { RADIUS_CARD, RADIUS_FULL, tokens } from "@/theme/tokens";
import { env } from "@/utils/env";

const PROFESSIONAL_LINKS = [
  { label: "Personal Information", href: "/(tabs)/profile/personal" as const },
  { label: "Emergency Contact", href: "/(tabs)/profile/emergency" as const },
  { label: "Bank Details", href: "/(tabs)/profile/bank" as const },
  { label: "Education & Skills", href: "/(tabs)/profile/education" as const },
  { label: "Company Assets", href: "/assets" as const },
  { label: "Meeting rooms", href: "/rooms" as const },
  { label: "Help & tickets", href: "/support" as const },
  { label: "My Training", href: "/training" as const },
  { label: "Performance", href: "/performance" as const },
  { label: "Separation", href: "/separation" as const },
  { label: "My Documents", href: "/documents" as const },
  { label: "Security Settings", href: "/(tabs)/profile/security" as const },
  {
    label: "Change password",
    href: "/(tabs)/profile/change-password" as const,
  },
  {
    label: "Forgot / reset password",
    href: "/forgot-password" as const,
    passEmail: true,
  },
  { label: "Policies", href: "/compliance" as const },
  { label: "Privacy Policy", href: "/privacy" as const },
  { label: "Terms of Use", href: "/terms" as const },
  {
    label: "Request account / data deletion",
    href: "/data-deletion" as const,
  },
] as const;

export default function ProfileScreen() {
  const router = useRouter();
  const { me, signOut, refreshMe } = useAuth();
  const [bio, setBio] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioLabel, setBioLabel] = useState("Biometrics");
  const [bioBusy, setBioBusy] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoGuideOpen, setPhotoGuideOpen] = useState(false);
  const [selfieOpen, setSelfieOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const photoCacheKey = useMemo(() => {
    if (!me?.has_profile_photo) return null;
    return `${me.employee_id}:${me.profile_photo_updated_at ?? "1"}`;
  }, [me?.employee_id, me?.has_profile_photo, me?.profile_photo_updated_at]);

  useEffect(() => {
    void (async () => {
      const cap = await getBiometricCapability();
      setBioLabel(cap.label);
      setBioAvailable(cap.available);
      setBio(await isBiometricUnlockEnabled());
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (env.useMock) return;
      if (!photoCacheKey) {
        setPhotoUri(null);
        return;
      }
      try {
        const uri = await resolveFeedMediaUri("/ess/me/photo", photoCacheKey);
        if (!cancelled) setPhotoUri(uri);
      } catch {
        if (!cancelled) setPhotoUri(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [photoCacheKey]);

  async function onToggleBiometric(next: boolean) {
    setBioBusy(true);
    setBioError(null);
    try {
      if (next) {
        if (!bioAvailable) {
          setBioError(
            Platform.OS === "web"
              ? "Device unlock is not available on web."
              : "Set up a fingerprint, Face ID, or screen lock in system settings first.",
          );
          return;
        }
        const ok = await authenticateWithBiometrics(
          `Enable ${bioLabel} unlock`,
        );
        if (!ok) {
          setBioError("Could not verify fingerprint, Face ID, or screen lock.");
          return;
        }
      }
      await setBiometricUnlockEnabled(next);
      setBio(next);
    } catch {
      setBioError("Failed to update device unlock.");
    } finally {
      setBioBusy(false);
    }
  }

  function openSelfieCamera() {
    setPhotoError(null);
    setPhotoGuideOpen(false);
    setSelfieOpen(true);
  }

  async function uploadSelfie(payload: SelfieCapturePayload) {
    setPhotoError(null);
    setPhotoBusy(true);
    const previousUri = photoUri;
    // Optimistic preview only while upload is in flight.
    if (payload.uri) setPhotoUri(payload.uri);
    try {
      const res = await essService.uploadProfilePhoto({
        image_base64: payload.base64,
        file_name: "selfie.jpg",
        challenge_id: payload.challengeId,
        nonce: payload.nonce,
        session_token: payload.sessionToken,
        ...(payload.base64Prev
          ? { image_base64_prev: payload.base64Prev }
          : {}),
      });
      if (res.data) {
        await refreshMe();
      }
      setSelfieOpen(false);
      setPhotoGuideOpen(false);
    } catch (err) {
      // Upload rejected (e.g. challenge/liveness/ClamAV) — do not keep a fake saved selfie.
      setPhotoUri(previousUri);
      setPhotoError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save profile photo. Try again.",
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <Screen
      scroll
      tabClearance
      animateEntrance={false}
      header={<AppHeader title="Profile" name={me?.display_name} />}
      contentStyle={styles.content}
    >
      {!me ? <AlertBox>Failed to load profile</AlertBox> : null}
      {bioError ? <ErrorBox>{bioError}</ErrorBox> : null}
      {photoError ? <ErrorBox>{photoError}</ErrorBox> : null}

      {me ? (
        <>
          <View style={styles.hero}>
            <View style={styles.avatarWrap}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Update profile photo"
                onPress={() => {
                  setPhotoError(null);
                  setPhotoGuideOpen(true);
                }}
                style={({ pressed }) => [pressed ? styles.pressed : null]}
              >
                <Avatar
                  name={me.display_name}
                  size="xl"
                  ring
                  uri={photoUri}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit profile photo"
                onPress={() => {
                  setPhotoError(null);
                  setPhotoGuideOpen(true);
                }}
                style={({ pressed }) => [
                  styles.editBadge,
                  pressed ? styles.pressed : null,
                ]}
                hitSlop={8}
              >
                {photoBusy ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <IconEdit size={14} color="#ffffff" />
                )}
              </Pressable>
            </View>
            <Text style={styles.photoHint}>Tap to update selfie</Text>
            <Text style={styles.name}>{me.display_name}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.designation} numberOfLines={1}>
                {me.designation || "-"}
              </Text>
              <View style={styles.roleChip}>
                <Text style={styles.roleChipText}>
                  {(
                    me.ess_role ||
                    me.role_codes?.[0] ||
                    (me.is_manager ? "Manager" : "Employee")
                  ).toString()}
                </Text>
              </View>
            </View>
            <View style={styles.idPill}>
              <Text style={styles.idText}>ID: {me.employee_code}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View iConnect+ Profile"
              onPress={() =>
                router.push({
                  pathname: "/feed-profile/[employeeId]",
                  params: { employeeId: me.employee_id },
                } as never)
              }
              style={({ pressed }) => [
                styles.iconnectBtn,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.iconnectBtnText}>View iConnect+ Profile</Text>
            </Pressable>
          </View>

          {isReviewDemoUser(me.email) ? (
            <FaceMatchLab context="profile" />
          ) : null}

          <View style={tokens.cardFlush}>
            <ContactRow
              icon={<IconBriefcase size={16} color={colors.primary} />}
              label="Designation"
              value={me.designation || "-"}
            />
            <ContactRow
              icon={<IconMail size={16} color={colors.primary} />}
              label="Email"
              value={me.email}
            />
            <ContactRow
              icon={<IconPhone size={16} color={colors.primary} />}
              label="Phone"
              value={me.mobile}
              last
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Professional Details</Text>
            <View style={tokens.cardFlush}>
              {PROFESSIONAL_LINKS.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => {
                    if ("passEmail" in item && item.passEmail && me.email) {
                      router.push({
                        pathname: "/forgot-password",
                        params: { email: me.email },
                      });
                      return;
                    }
                    router.push(item.href as never);
                  }}
                  style={({ pressed }) => [
                    styles.professionalRow,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <View style={tokens.iconTile}>
                    <IconUser size={16} color={colors.primary} />
                  </View>
                  <Text style={styles.professionalLabel}>{item.label}</Text>
                  <IconChevronRight size={18} color={colors.outlineVariant} />
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.securityHeading}>
              <Text style={styles.sectionHeading}>Security</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Manage security settings"
                onPress={() => router.push("/(tabs)/profile/security")}
                hitSlop={8}
              >
                <Text style={styles.manage}>Manage</Text>
              </Pressable>
            </View>
            <Card style={styles.securityCard}>
              <SecuritySummary
                title="App unlock"
                subtitle={
                  bioAvailable
                    ? `On — require ${bioLabel} when reopening the app`
                    : "Off — set up fingerprint, Face ID, or screen lock in system settings"
                }
                on={bio}
                disabled={bioBusy || (!bioAvailable && !bio)}
                onChange={(next) => void onToggleBiometric(next)}
              />
              {!bioAvailable && Platform.OS !== "web" ? (
                <Text style={styles.bioHint}>
                  Device unlock unavailable until biometrics or a PIN / pattern
                  is enrolled on this phone.
                </Text>
              ) : null}
              {Platform.OS === "web" ? (
                <Text style={styles.bioHint}>
                  Biometric unlock is available in the iOS / Android app, not in
                  the browser.
                </Text>
              ) : null}
            </Card>
          </View>

          {me.is_ess_admin && me.admin_use_web_portal ? (
            <View style={styles.adminCard}>
              <Text style={styles.adminTitle}>HR / admin access</Text>
              <Text style={styles.adminCopy}>
                Your account has admin permissions. Use the HRMS web portal
                for configuration, bulk operations, and helpdesk agent tools.
              </Text>
              <Text style={styles.adminMeta}>
                Role: {me.ess_role ?? "admin"} · {me.role_codes?.join(", ") || "-"}
              </Text>
            </View>
          ) : null}

          <View style={tokens.cardFlush}>
            <Text style={styles.employmentLabel}>Employment</Text>
            <FieldRow label="Joined" value={me.date_of_joining} />
            <FieldRow label="Designation" value={me.designation} />
            <FieldRow label="Status" value={me.status} />
          </View>
        </>
      ) : null}

      <Button
        title="Logout"
        variant="danger"
        icon={<IconLogout size={18} color={colors.error} />}
        onPress={() => void signOut()}
      />
      <Text style={styles.version}>Version 2.4.1 (2024.11)</Text>

      <AppModal
        visible={photoGuideOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!photoBusy) setPhotoGuideOpen(false);
        }}
      >
        <View style={styles.guideBackdrop}>
          <View style={styles.guideCard}>
            <Text style={styles.guideTitle}>Upload a clear selfie</Text>
            <Text style={styles.guideBody}>
              Use the in-app camera only. You will get a random pose prompt and a
              live dual-frame capture so a saved photo cannot be uploaded. Keep
              your face centered with good lighting — this selfie becomes your
              enrolled face for attendance match.
            </Text>
            <Button
              title="Open camera"
              disabled={photoBusy}
              onPress={openSelfieCamera}
            />
            <Button
              title="Cancel"
              variant="secondary"
              disabled={photoBusy}
              onPress={() => setPhotoGuideOpen(false)}
            />
          </View>
        </View>
      </AppModal>

      <SelfieCaptureModal
        visible={selfieOpen}
        busy={photoBusy}
        purpose="enroll"
        onClose={() => {
          if (!photoBusy) setSelfieOpen(false);
        }}
        onCaptured={(payload) => void uploadSelfie(payload)}
      />
    </Screen>
  );
}

function ContactRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.contactRow, last ? styles.contactRowLast : null]}>
      <View style={styles.contactIcon}>{icon}</View>
      <View style={styles.contactCopy}>
        <Text style={styles.contactLabel}>{label}</Text>
        <Text style={styles.contactValue} numberOfLines={1}>
          {value || "-"}
        </Text>
      </View>
    </View>
  );
}

function SecuritySummary({
  title,
  subtitle,
  on,
  onChange,
  disabled,
}: {
  title: string;
  subtitle: string;
  on: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!on)}
      style={({ pressed }) => [
        styles.securityRow,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.securityDisabled : null,
      ]}
    >
      <View style={[styles.securityIcon, on ? styles.securityIconOn : null]}>
        <IconFingerprint
          size={18}
          color={on ? colors.primary : colors.onSurfaceVariant}
        />
      </View>
      <View style={styles.securityCopy}>
        <Text style={styles.securityTitle}>{title}</Text>
        <Text style={styles.securitySub}>{subtitle}</Text>
      </View>
      <View
        style={[styles.switchTrack, on ? styles.switchOn : styles.switchOff]}
      >
        <View
          style={[styles.switchThumb, on ? styles.switchThumbOn : null]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16, gap: 14 },
  pressed: { opacity: 0.75 },
  hero: { alignItems: "center", paddingTop: 2, paddingBottom: 2 },
  avatarWrap: { position: "relative" },
  editBadge: {
    position: "absolute",
    right: 2,
    bottom: 2,
    width: 30,
    height: 30,
    borderRadius: RADIUS_FULL,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.surfaceLowest,
    ...Platform.select({
      web: { cursor: "pointer" } as object,
      default: {},
    }),
  },
  photoHint: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: "600",
    color: colors.primary,
  },
  name: {
    marginTop: 8,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
    color: colors.onSurface,
  },
  guideBackdrop: {
    flex: 1,
    backgroundColor: "rgba(11, 28, 48, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  guideCard: {
    width: "100%",
    maxWidth: 340,
    borderRadius: RADIUS_CARD,
    backgroundColor: colors.surfaceLowest,
    padding: 20,
    gap: 12,
    borderCurve: "continuous",
  },
  guideTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.onSurface,
    letterSpacing: -0.2,
  },
  guideBody: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.onSurfaceVariant,
    marginBottom: 4,
  },
  metaRow: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    maxWidth: "100%",
    paddingHorizontal: 8,
  },
  designation: {
    flexShrink: 1,
    fontSize: 14,
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  roleChip: {
    borderRadius: RADIUS_FULL,
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  roleChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primary,
    textTransform: "capitalize",
  },
  idPill: {
    marginTop: 10,
    borderRadius: RADIUS_FULL,
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  idText: { fontSize: 12, fontWeight: "700", color: colors.primary },
  iconnectBtn: {
    marginTop: 12,
    borderRadius: RADIUS_FULL,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceLowest,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  iconnectBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onSurface,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(200,206,220,0.45)",
  },
  contactRowLast: { borderBottomWidth: 0 },
  contactIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryMuted,
  },
  contactCopy: { flex: 1, minWidth: 0, gap: 1 },
  contactLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
    letterSpacing: 0.2,
  },
  contactValue: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurface,
  },
  section: { gap: 8 },
  sectionHeading: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
    color: colors.onSurface,
  },
  professionalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(200,206,220,0.45)",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  professionalLabel: { flex: 1, fontSize: 14, fontWeight: "500", color: colors.onSurface },
  securityHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  manage: { fontSize: 14, fontWeight: "600", color: colors.primary },
  securityCard: { padding: 8, gap: 6 },
  securityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    padding: 12,
  },
  securityDisabled: { opacity: 0.55 },
  securityIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADIUS_FULL,
    backgroundColor: colors.surfaceLow,
  },
  securityIconOn: { backgroundColor: colors.primaryMuted },
  securityCopy: { flex: 1 },
  securityTitle: { fontSize: 15, fontWeight: "600", color: colors.onSurface },
  securitySub: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onSurfaceVariant,
  },
  bioHint: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onSurfaceVariant,
  },
  switchTrack: {
    width: 48,
    height: 28,
    paddingHorizontal: 2,
    justifyContent: "center",
    borderRadius: RADIUS_FULL,
  },
  switchOn: {
    backgroundColor: colors.primary,
    alignItems: "flex-end",
  },
  switchOff: {
    backgroundColor: colors.outlineVariant,
    alignItems: "flex-start",
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: RADIUS_FULL,
    backgroundColor: "#ffffff",
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 2,
    elevation: 2,
  },
  switchThumbOn: {
    shadowOpacity: 0.22,
  },
  adminCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryFixed,
    borderRadius: RADIUS_CARD,
    backgroundColor: colors.surfaceLow,
    padding: 16,
    gap: 4,
    borderCurve: "continuous",
  },
  adminTitle: { fontSize: 14, fontWeight: "600", color: colors.primary },
  adminCopy: { fontSize: 14, lineHeight: 20, color: colors.onSurfaceVariant },
  adminMeta: { marginTop: 4, fontSize: 12, color: colors.onSurfaceVariant },
  employmentLabel: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    color: colors.onSurfaceVariant,
  },
  version: {
    paddingBottom: 8,
    textAlign: "center",
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
});
