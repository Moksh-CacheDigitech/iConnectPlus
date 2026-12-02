import {
  createElement,
  useMemo,
  useState,
} from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { AppModal } from "@/components/ui/AppModal";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { colors, radii } from "@/theme/colors";

type Props = {
  value: Date | null;
  onChange: (next: Date | null) => void;
  minimumDate?: Date;
  disabled?: boolean;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDeadlineLabel(d: Date | null): string {
  if (!d) return "Pick date & time";
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toDateInputValue(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toTimeInputValue(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const webFieldCss: Record<string, string | number> = {
  width: "100%",
  boxSizing: "border-box",
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.outlineVariant,
  borderRadius: 12,
  paddingLeft: 12,
  paddingRight: 12,
  paddingTop: 12,
  paddingBottom: 12,
  fontSize: 16,
  lineHeight: "22px",
  color: colors.onSurface,
  backgroundColor: colors.surfaceLowest,
  fontFamily: "inherit",
  minHeight: 48,
  // Android Chrome PWA: make the native calendar/clock affordance obvious.
  colorScheme: "light",
};

/**
 * Real DOM date/time controls — RN-web TextInput ignores `type="datetime-local"`,
 * so PWA users never get a calendar/clock. Separate date + time is the most
 * reliable across Android Chrome and desktop browsers.
 */
function WebDateTimeFields({
  value,
  onChange,
  minimumDate,
  disabled,
}: Props) {
  const dateStr = value ? toDateInputValue(value) : "";
  const timeStr = value ? toTimeInputValue(value) : "";
  const minDateStr = minimumDate ? toDateInputValue(minimumDate) : undefined;

  function emit(nextDate: string, nextTime: string) {
    if (!nextDate.trim() && !nextTime.trim()) {
      onChange(null);
      return;
    }

    const base = value ?? minimumDate ?? new Date();
    let y = base.getFullYear();
    let m = base.getMonth();
    let d = base.getDate();
    let h = 18;
    let min = 0;

    if (nextDate.trim()) {
      const [yy, mm, dd] = nextDate.split("-").map((p) => Number(p));
      if (!Number.isFinite(yy) || !Number.isFinite(mm) || !Number.isFinite(dd)) {
        return;
      }
      y = yy;
      m = mm - 1;
      d = dd;
    } else {
      // Time-only: clamp to today / minimumDate calendar day.
      const day = minimumDate && minimumDate > new Date() ? minimumDate : new Date();
      y = day.getFullYear();
      m = day.getMonth();
      d = day.getDate();
    }

    if (nextTime.trim()) {
      const [hh, mi] = nextTime.split(":").map((p) => Number(p));
      if (!Number.isFinite(hh) || !Number.isFinite(mi)) return;
      h = hh;
      min = mi;
    } else if (value) {
      h = value.getHours();
      min = value.getMinutes();
    }

    const next = new Date(y, m, d, h, min, 0, 0);
    if (Number.isNaN(next.getTime())) return;
    onChange(next);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.webRow}>
        <View style={styles.webCol}>
          <Text style={styles.webLabel}>Date</Text>
          {createElement("input", {
            type: "date",
            value: dateStr,
            min: minDateStr,
            disabled: Boolean(disabled),
            onChange: (e: { target: { value: string } }) =>
              emit(e.target.value, timeStr || "18:00"),
            style: webFieldCss,
            "aria-label": "Deadline date",
          })}
        </View>
        <View style={styles.webCol}>
          <Text style={styles.webLabel}>Time</Text>
          {createElement("input", {
            type: "time",
            value: timeStr,
            disabled: Boolean(disabled),
            onChange: (e: { target: { value: string } }) =>
              emit(dateStr || toDateInputValue(minimumDate ?? new Date()), e.target.value),
            style: webFieldCss,
            "aria-label": "Deadline time",
          })}
        </View>
      </View>
      {value ? (
        <Pressable
          onPress={() => onChange(null)}
          disabled={disabled}
          style={styles.clear}
        >
          <Text style={styles.clearText}>Clear</Text>
        </Pressable>
      ) : (
        <Text style={styles.webHint}>Tap date / time to open the browser picker</Text>
      )}
    </View>
  );
}

/** Calendar + clock deadline picker (native popup on iOS/Android; browser pickers on web/PWA). */
export function DeadlineDateTimePicker({
  value,
  onChange,
  minimumDate,
  disabled,
}: Props) {
  const [iosOpen, setIosOpen] = useState(false);
  const [androidMode, setAndroidMode] = useState<"date" | "time" | null>(null);
  const draft = useMemo(() => value ?? new Date(), [value]);

  function openNative() {
    if (disabled) return;
    if (Platform.OS === "ios") {
      setIosOpen(true);
      return;
    }
    setAndroidMode("date");
  }

  function onAndroidChange(event: DateTimePickerEvent, selected?: Date) {
    if (event.type === "dismissed") {
      setAndroidMode(null);
      return;
    }
    const next = selected ?? draft;
    if (androidMode === "date") {
      const merged = new Date(draft);
      merged.setFullYear(next.getFullYear(), next.getMonth(), next.getDate());
      onChange(merged);
      setAndroidMode("time");
      return;
    }
    const merged = new Date(draft);
    merged.setHours(next.getHours(), next.getMinutes(), 0, 0);
    onChange(merged);
    setAndroidMode(null);
  }

  function onIosChange(_event: DateTimePickerEvent, selected?: Date) {
    if (selected) onChange(selected);
  }

  if (Platform.OS === "web") {
    return (
      <WebDateTimeFields
        value={value}
        onChange={onChange}
        minimumDate={minimumDate}
        disabled={disabled}
      />
    );
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={openNative}
        disabled={disabled}
        style={[styles.field, disabled && styles.fieldDisabled]}
      >
        <Text style={[styles.fieldText, !value && styles.placeholder]}>
          {formatDeadlineLabel(value)}
        </Text>
        <Text style={styles.fieldHint}>Calendar · Clock</Text>
      </Pressable>
      {value ? (
        <Pressable
          onPress={() => onChange(null)}
          disabled={disabled}
          style={styles.clear}
        >
          <Text style={styles.clearText}>Clear</Text>
        </Pressable>
      ) : null}

      {Platform.OS === "android" && androidMode ? (
        <DateTimePicker
          value={draft}
          mode={androidMode}
          display="default"
          minimumDate={minimumDate}
          onChange={onAndroidChange}
        />
      ) : null}

      {Platform.OS === "ios" ? (
        <AppModal visible={iosOpen} transparent animationType="slide">
          <View style={styles.iosBackdrop}>
            <View style={styles.iosSheet}>
              <View style={styles.iosTop}>
                <Pressable onPress={() => setIosOpen(false)}>
                  <Text style={styles.iosBtn}>Done</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onChange(null);
                    setIosOpen(false);
                  }}
                >
                  <Text style={[styles.iosBtn, { color: colors.error }]}>
                    Clear
                  </Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={draft}
                mode="datetime"
                display="spinner"
                minimumDate={minimumDate}
                onChange={onIosChange}
                style={{ alignSelf: "center" } as ViewStyle}
              />
            </View>
          </View>
        </AppModal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  webRow: {
    flexDirection: "row",
    gap: 10,
  },
  webCol: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  webLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.onSurfaceVariant,
    letterSpacing: 0.2,
  },
  webHint: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  field: {
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: colors.surfaceLowest,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  fieldDisabled: { opacity: 0.5 },
  fieldText: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.onSurface },
  placeholder: { color: colors.outline, fontWeight: "500" },
  fieldHint: { fontSize: 11, fontWeight: "700", color: colors.primary },
  clear: { alignSelf: "flex-start", paddingVertical: 2 },
  clearText: { color: colors.onSurfaceVariant, fontSize: 12, fontWeight: "600" },
  iosBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  iosSheet: {
    backgroundColor: colors.surfaceLowest,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 24,
  },
  iosTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iosBtn: { color: colors.primary, fontWeight: "700", fontSize: 16 },
});
