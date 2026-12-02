import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  SelfieCaptureModal,
  type SelfieCapturePayload,
} from "@/components/profile/SelfieCaptureModal";
import { Button, ErrorBox } from "@/components/ui";
import { formatFaceMatchError } from "@/lib/face-match-copy";
import { ApiClientError } from "@/services/api-client";
import { essService } from "@/services/ess-service";
import { colors } from "@/theme/colors";
import { RADIUS_CARD } from "@/theme/tokens";

type LabMode = "match" | "enroll" | null;

type Props = {
  /** Where this lab sits — copy tweaks only. */
  context: "profile" | "attendance";
};

/**
 * Review/demo-only controls to retest face match and re-enroll selfie
 * as many times as needed (no daily lock / soft UX gates).
 */
export function FaceMatchLab({ context }: Props) {
  const [mode, setMode] = useState<LabMode>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraKey, setCameraKey] = useState(0);

  async function onMatch(payload: SelfieCapturePayload) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await essService.faceVerify({
        image_base64: payload.base64,
        ...(payload.base64Prev
          ? { image_base64_prev: payload.base64Prev }
          : {}),
        challenge_id: payload.challengeId,
        nonce: payload.nonce,
        session_token: payload.sessionToken,
      });
      if (!res.data?.verified) {
        setError(
          formatFaceMatchError(
            res.data?.message || "Face does not match. Try again.",
          ),
        );
        return;
      }
      setMessage(
        res.data.message ||
          (context === "attendance"
            ? "Attendance face match OK — you can punch again anytime."
            : "Face match OK against enrolled selfie."),
      );
      setError(null);
      setMode(null);
    } catch (err) {
      setError(
        formatFaceMatchError(
          err instanceof ApiClientError ? err.message : "Face does not match.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onEnroll(payload: SelfieCapturePayload) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await essService.uploadProfilePhoto({
        image_base64: payload.base64,
        file_name: "face-lab-enroll.jpg",
        challenge_id: payload.challengeId,
        nonce: payload.nonce,
        session_token: payload.sessionToken,
        ...(payload.base64Prev
          ? { image_base64_prev: payload.base64Prev }
          : {}),
      });
      setMessage("Enrolled selfie updated. Run face match again to confirm.");
      setMode(null);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not update enrolled selfie",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Face match lab (demo)</Text>
      <Text style={styles.copy}>
        Review accounts only — retest attendance face match and selfie enrollment
        as many times as you need.
      </Text>
      {error && mode === null ? <ErrorBox>{error}</ErrorBox> : null}
      {message ? <Text style={styles.ok}>{message}</Text> : null}
      <Button
        title="1 · Test face match"
        variant="secondary"
        disabled={busy}
        onPress={() => {
          setError(null);
          setMessage(null);
          setMode("match");
          setCameraKey((k) => k + 1);
        }}
      />
      <Button
        title="2 · Update enrolled selfie"
        variant="secondary"
        disabled={busy}
        onPress={() => {
          setError(null);
          setMessage(null);
          setMode("enroll");
          setCameraKey((k) => k + 1);
        }}
      />

      <SelfieCaptureModal
        key={`lab-${mode}-${cameraKey}`}
        visible={mode !== null}
        busy={busy}
        purpose={mode === "enroll" ? "enroll" : "verify"}
        submitError={error}
        onClose={() => {
          if (!busy) setMode(null);
        }}
        onCaptured={(payload) => {
          setError(null);
          void (mode === "enroll" ? onEnroll(payload) : onMatch(payload));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS_CARD,
    backgroundColor: colors.surfaceLowest,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.outlineVariant,
    padding: 14,
    gap: 10,
    borderCurve: "continuous",
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.onSurface,
  },
  copy: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.onSurfaceVariant,
  },
  ok: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.success,
    fontWeight: "600",
  },
});
