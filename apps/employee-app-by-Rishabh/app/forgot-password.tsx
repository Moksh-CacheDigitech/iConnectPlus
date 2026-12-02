import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BrandMark } from "@/components/brand-mark";
import { Button, ErrorBox, Screen, TextField } from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { ApiClientError, authService } from "@/services/api-client";
import { colors, radii } from "@/theme/colors";
import { elevation } from "@/theme/elevation";
import { GUTTER, gradients } from "@/theme/tokens";
import { ESS_COMPANY_CODE } from "./login";

type Step = "email" | "otp";

const PASSWORD_HINT =
  "Use 8+ characters with upper & lower case, a number, and a symbol.";

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { status, signOut } = useAuth();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const initialEmail = useMemo(
    () => firstParam(params.email).trim(),
    [params.email],
  );

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);

  async function sendOtp(targetEmail: string) {
    const res = await authService.essForgotPassword({
      company_code: ESS_COMPANY_CODE,
      email: targetEmail,
    });
    setInfo(
      res.message ||
        "If that email matches an employee account, a 6-digit code was sent. It expires in 10 minutes.",
    );
  }

  async function onRequestCode() {
    setError(null);
    setInfo(null);
    const mail = email.trim().toLowerCase();
    if (!mail || !mail.includes("@")) {
      setError("Enter the work email linked to your account.");
      return;
    }
    setLoading(true);
    try {
      await sendOtp(mail);
      setEmail(mail);
      setStep("otp");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not send reset code. Try again shortly.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    setError(null);
    setResendBusy(true);
    try {
      await sendOtp(email.trim().toLowerCase());
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not resend code. Wait a minute and try again.",
      );
    } finally {
      setResendBusy(false);
    }
  }

  async function onReset() {
    setError(null);
    const code = otp.trim();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    if (password.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("New password and confirmation do not match.");
      return;
    }
    setLoading(true);
    try {
      await authService.essResetPassword({
        company_code: ESS_COMPANY_CODE,
        email: email.trim().toLowerCase(),
        otp: code,
        new_password: password,
      });
      // Server revokes sessions; clear local auth so login is not skipped.
      if (status === "signedIn") {
        try {
          await signOut();
        } catch {
          // still continue to login
        }
      }
      router.replace({
        pathname: "/login",
        params: { reset: "1" },
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not reset password. Check the code and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      animateEntrance={false}
      contentStyle={styles.screenBody}
      style={styles.screen}
    >
      <LinearGradient
        colors={gradients.heroWash}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.wash}
        pointerEvents="none"
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <BrandMark size={64} style={styles.logo} />
            <Text style={styles.product}>iConnect+</Text>
            <Text style={styles.title}>
              {step === "email" ? "Forgot password?" : "Enter reset code"}
            </Text>
            <Text style={styles.subtitle}>
              {step === "email"
                ? "We will email a one-time code to reset your mobile app password. Your ERP web password stays unchanged."
                : `Enter the 6-digit code sent to ${email}, then choose a new app password.`}
            </Text>
          </View>

          <View style={styles.formCard}>
            <View style={styles.form}>
              {step === "email" ? (
                <>
                  <TextField
                    label="Work email"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    autoComplete="email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="name@company.com"
                    returnKeyType="go"
                    onSubmitEditing={() => void onRequestCode()}
                  />
                  {error ? <ErrorBox>{error}</ErrorBox> : null}
                  <Button
                    title="Send reset code"
                    loading={loading}
                    onPress={() => {
                      Keyboard.dismiss();
                      void onRequestCode();
                    }}
                  />
                </>
              ) : (
                <>
                  {info ? (
                    <View style={styles.infoBox}>
                      <Text style={styles.infoText}>{info}</Text>
                    </View>
                  ) : null}
                  <TextField
                    label="6-digit code"
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChangeText={(t) =>
                      setOtp(t.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="••••••"
                    returnKeyType="next"
                  />
                  <TextField
                    label="New app password"
                    secureTextEntry
                    textContentType="newPassword"
                    autoComplete="new-password"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Create a strong password"
                  />
                  <Text style={styles.hint}>{PASSWORD_HINT}</Text>
                  <TextField
                    label="Confirm new password"
                    secureTextEntry
                    textContentType="newPassword"
                    value={confirm}
                    onChangeText={setConfirm}
                    returnKeyType="go"
                    onSubmitEditing={() => void onReset()}
                  />
                  {error ? <ErrorBox>{error}</ErrorBox> : null}
                  <Button
                    title="Reset password"
                    loading={loading}
                    onPress={() => {
                      Keyboard.dismiss();
                      void onReset();
                    }}
                  />
                  <Button
                    title="Resend code"
                    variant="secondary"
                    loading={resendBusy}
                    onPress={() => void onResend()}
                  />
                  <Pressable
                    onPress={() => {
                      setStep("email");
                      setOtp("");
                      setPassword("");
                      setConfirm("");
                      setError(null);
                      setInfo(null);
                    }}
                    style={styles.backLink}
                    accessibilityRole="button"
                  >
                    <Text style={styles.backLinkText}>Use a different email</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>

          <Pressable
            onPress={() => router.replace("/login")}
            style={styles.footer}
            accessibilityRole="button"
          >
            <Text style={styles.footerText}>
              Remembered it? <Text style={styles.footerLink}>Back to sign in</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  screenBody: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: GUTTER,
    paddingTop: 28,
    paddingBottom: 32,
  },
  wash: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 280,
  },
  hero: { alignItems: "center", marginBottom: 24 },
  logo: {
    marginBottom: 16,
    ...elevation("md"),
  },
  product: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.primary,
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.onSurface,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
    textAlign: "center",
    maxWidth: 320,
  },
  formCard: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceLowest,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(200,206,220,0.55)",
    padding: 20,
    borderCurve: "continuous",
    ...elevation("md"),
  },
  form: { gap: 14 },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.onSurfaceVariant,
    marginTop: -6,
  },
  infoBox: {
    backgroundColor: "#eff6ff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(0,74,198,0.18)",
  },
  infoText: { fontSize: 13, lineHeight: 18, color: colors.primary, fontWeight: "500" },
  backLink: {
    alignItems: "center",
    paddingVertical: 4,
    ...Platform.select({
      web: { cursor: "pointer" } as object,
      default: {},
    }),
  },
  backLinkText: { fontSize: 14, fontWeight: "600", color: colors.primary },
  footer: { marginTop: 28, alignItems: "center" },
  footerText: { fontSize: 14, color: colors.onSurfaceVariant },
  footerLink: { fontWeight: "600", color: colors.primary },
});
