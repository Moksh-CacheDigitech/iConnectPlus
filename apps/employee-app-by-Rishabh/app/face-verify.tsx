import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import {
  SelfieCaptureModal,
  type SelfieCapturePayload,
} from "@/components/profile/SelfieCaptureModal";
import { Button, Screen } from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { markFaceVerified } from "@/lib/face-auth";
import {
  formatFaceMatchError,
  isFaceMismatchMessage,
} from "@/lib/face-match-copy";
import { ApiClientError } from "@/services/api-client";
import { essService } from "@/services/ess-service";
import { colors } from "@/theme/colors";
import { env } from "@/utils/env";

/** Mobile browser chrome (not installed PWA) needs scroll + compact layout. */
const WEB_MOBILE_BROWSER = Platform.OS === "web";

type Mode = "verify" | "enroll";

/** Pose / liveness / challenge failures — user should capture again. */
function isRetryableCaptureError(message: string | null): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("pose") ||
    lower.includes("liveness") ||
    lower.includes("motion") ||
    lower.includes("challenge") ||
    lower.includes("no face") ||
    lower.includes("face not found") ||
    lower.includes("quality") ||
    lower.includes("turn your face") ||
    lower.includes("look_") ||
    lower.includes("capture") ||
    lower.includes("retry") ||
    lower.includes("try again")
  );
}

function parseModeParam(raw: string | string[] | undefined): Mode | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === "enroll" || value === "verify") return value;
  return null;
}

export default function FaceVerifyScreen() {
  const router = useRouter();
  const { refreshMe } = useAuth();
  const params = useLocalSearchParams<{
    next?: string | string[];
    mode?: string | string[];
  }>();
  const nextParam = Array.isArray(params.next) ? params.next[0] : params.next;
  const modeParam = parseModeParam(params.mode);

  /** Hard gate: opened explicitly for missing selfie — cannot leave until saved. */
  const forcedEnroll = modeParam === "enroll";

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<Mode>(modeParam ?? "verify");
  const [cameraKey, setCameraKey] = useState(0);

  useEffect(() => {
    if (modeParam) setMode(modeParam);
  }, [modeParam]);

  const canResetSelfie = useMemo(
    () => !forcedEnroll && mode === "verify" && isFaceMismatchMessage(error),
    [forcedEnroll, mode, error],
  );

  const canRetryCapture = useMemo(
    () =>
      Boolean(error) &&
      (isRetryableCaptureError(error) ||
        isFaceMismatchMessage(error) ||
        mode === "enroll"),
    [error, mode],
  );

  function retryCapture() {
    setError(null);
    setLoading(false);
    setCameraKey((k) => k + 1);
  }

  async function finish() {
    await markFaceVerified();
    try {
      await refreshMe();
    } catch {
      // continue even if me refresh fails
    }
    router.replace((nextParam as "/(tabs)/feed") || "/(tabs)/feed");
  }

  async function onVerifyCaptured(payload: SelfieCapturePayload) {
    setLoading(true);
    setError(null);
    try {
      if (env.useMock) {
        await finish();
        return;
      }
      const verify = await essService.faceVerify({
        image_base64: payload.base64,
        ...(payload.base64Prev
          ? { image_base64_prev: payload.base64Prev }
          : {}),
        challenge_id: payload.challengeId,
        nonce: payload.nonce,
        session_token: payload.sessionToken,
      });
      if (!verify.data?.verified) {
        setError(
          formatFaceMatchError(
            verify.data?.message || "Face does not match. Try again.",
          ),
        );
        return;
      }
      await finish();
    } catch (err) {
      setError(
        formatFaceMatchError(
          err instanceof ApiClientError
            ? err.message
            : "Face does not match.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function onEnrollCaptured(payload: SelfieCapturePayload) {
    setLoading(true);
    setError(null);
    try {
      if (env.useMock) {
        await finish();
        return;
      }
      await essService.uploadProfilePhoto({
        image_base64: payload.base64,
        file_name: forcedEnroll ? "face-enroll.jpg" : "face-reset.jpg",
        challenge_id: payload.challengeId,
        nonce: payload.nonce,
        session_token: payload.sessionToken,
        ...(payload.base64Prev
          ? { image_base64_prev: payload.base64Prev }
          : {}),
      });
      await finish();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : forcedEnroll
            ? "Could not save selfie. Try again."
            : "Could not reset enrolled selfie. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (env.useMock) {
    return (
      <Screen contentStyle={styles.content}>
        <View style={styles.center}>
          <Text style={styles.title}>
            {forcedEnroll || mode === "enroll"
              ? "Enroll selfie"
              : "Face verification"}
          </Text>
          <Text style={styles.sub}>Demo mode — no camera required.</Text>
          <Button
            title="Continue (demo)"
            loading={loading}
            onPress={() => void finish()}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      scroll={WEB_MOBILE_BROWSER}
      animateEntrance={false}
      contentStyle={styles.pageContent}
    >
      {mode === "enroll" ? (
        <View style={styles.enrollBanner}>
          <Text style={styles.title}>
            {forcedEnroll ? "Add your selfie" : "Reset enrolled selfie"}
          </Text>
          <Text style={styles.resetHint}>
            {forcedEnroll
              ? WEB_MOBILE_BROWSER
                ? "Center your face, then tap Capture. This becomes your attendance selfie."
                : "Capture a clear live selfie before continuing. This becomes your enrolled face for attendance check-in and check-out."
              : "Capture a clear live selfie. This replaces your enrolled face used for login and attendance match."}
          </Text>
          {!forcedEnroll ? (
            <Button
              title="Back to verify"
              variant="ghost"
              disabled={loading}
              onPress={() => {
                setError(null);
                setMode("verify");
                setCameraKey((k) => k + 1);
              }}
            />
          ) : null}
        </View>
      ) : null}
      {canResetSelfie ? (
        <View style={styles.resetBox}>
          <Text style={styles.resetHint}>
            Lighting or an outdated profile selfie can cause this. Capture a new
            enrolled selfie with the live camera, then try again.
          </Text>
          <Button
            title="Reset enrolled selfie"
            variant="secondary"
            disabled={loading}
            onPress={() => {
              setError(null);
              setMode("enroll");
              setCameraKey((k) => k + 1);
            }}
          />
        </View>
      ) : null}
      <SelfieCaptureModal
        key={`${mode}-${cameraKey}`}
        visible
        presentation="page"
        hideHeader={mode === "enroll"}
        busy={loading}
        purpose={mode === "enroll" ? "enroll" : "verify"}
        submitError={error}
        onClose={() => undefined}
        onCaptured={(payload) => {
          setError(null);
          void (mode === "enroll"
            ? onEnrollCaptured(payload)
            : onVerifyCaptured(payload));
        }}
      />
      {error && canRetryCapture ? (
        <View style={styles.retryRow}>
          <Button
            title="Try capture again"
            variant="ghost"
            disabled={loading}
            onPress={retryCapture}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: "center" },
  pageContent: {
    flexGrow: 1,
    justifyContent: "flex-start",
    paddingHorizontal: 0,
  },
  center: { gap: 14, paddingVertical: 40 },
  enrollBanner: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 2,
    gap: 4,
  },
  resetBox: {
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  resetHint: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  retryRow: {
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.onSurface,
    textAlign: "center",
  },
  sub: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 8,
  },
});
