import { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { IconEye, IconEyeOff } from "@/components/icons";
import { colors } from "@/theme/colors";
import { tokens } from "@/theme/tokens";

type Props = TextInputProps & {
  label?: string;
  hint?: string;
  /**
   * Eye toggle for password fields. Defaults to on when `secureTextEntry` is set.
   */
  showPasswordToggle?: boolean;
};

/** Matches the PWA `input` class, including the focus surface swap. */
export function TextField({
  label,
  hint,
  style,
  accessibilityLabel,
  secureTextEntry,
  showPasswordToggle,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const toggle =
    showPasswordToggle ?? Boolean(secureTextEntry);
  const hidden = Boolean(secureTextEntry) && !visible;

  return (
    <View style={styles.wrap} collapsable={false}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.inputShell} pointerEvents="box-none" collapsable={false}>
        <TextInput
          accessibilityLabel={accessibilityLabel ?? label}
          placeholderTextColor="rgba(67,70,85,0.7)"
          secureTextEntry={hidden}
          // Keep inputs focusable on Android Chrome PWA / WebView.
          showSoftInputOnFocus
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            tokens.input,
            focused ? tokens.inputFocused : null,
            toggle ? styles.inputWithToggle : null,
            Platform.OS === "web" ? styles.inputWeb : null,
            style,
          ]}
          {...rest}
        />
        {toggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
            hitSlop={8}
            onPress={() => setVisible((v) => !v)}
            style={({ pressed }) => [
              styles.toggle,
              pressed ? styles.togglePressed : null,
            ]}
          >
            {visible ? (
              <IconEyeOff size={20} color={colors.onSurfaceVariant} />
            ) : (
              <IconEye size={20} color={colors.onSurfaceVariant} />
            )}
          </Pressable>
        ) : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: -0.1,
    color: colors.onSurfaceVariant,
  },
  inputShell: {
    position: "relative",
    justifyContent: "center",
  },
  inputWithToggle: {
    paddingRight: 48,
  },
  inputWeb: {
    // RN-web: keep native-like caret/keyboard behavior on Android Chrome PWA.
    outlineStyle: "none",
  } as object,
  toggle: {
    position: "absolute",
    right: 4,
    top: 0,
    bottom: 0,
    width: 40,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    ...Platform.select({
      web: { cursor: "pointer" } as object,
      default: {},
    }),
  },
  togglePressed: { opacity: 0.7 },
  hint: { fontSize: 12, lineHeight: 16, color: colors.onSurfaceVariant },
});
