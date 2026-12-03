import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppModal } from "@/components/ui";
import { IconClose, IconPlus } from "@/components/icons";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/services/api-client";
import { essService } from "@/services/ess-service";
import { colors } from "@/theme/colors";
import type { EssStoryHighlight } from "@/types/api";

type Props = {
  storyId: string | null;
  visible: boolean;
  onClose: () => void;
  onDone?: () => void;
};

/**
 * Post-publish / in-viewer sheet: create a highlight or add to an existing one.
 * Single bottom sheet — never stacks over StoryComposer chrome.
 */
export function HighlightPromptSheet({
  storyId,
  visible,
  onClose,
  onDone,
}: Props) {
  const insets = useSafeAreaInsets();
  const { me } = useAuth();
  const [rows, setRows] = useState<EssStoryHighlight[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (!visible) {
      setCreating(false);
      setTitle("");
      setError(null);
      return;
    }
    const ownerId = me?.employee_id;
    if (!ownerId) return;
    let cancelled = false;
    setLoading(true);
    essService
      .highlightsByAuthor(ownerId)
      .then((res) => {
        if (!cancelled) setRows(res.data ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          setRows([]);
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load highlights",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, me?.employee_id]);

  async function createNew() {
    if (!storyId || !title.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await essService.createHighlight({
        title: title.trim(),
        story_id: storyId,
      });
      onDone?.();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not create",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addTo(highlightId: string) {
    if (!storyId || busy) return;
    setBusy(true);
    setError(null);
    try {
      await essService.addStoryToHighlight(highlightId, storyId);
      onDone?.();
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not add");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppModal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(14, insets.bottom + 10) },
          ]}
        >
          <View style={styles.handleRow}>
            <View style={styles.handle} />
            <Text style={styles.title}>Add to highlight</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={styles.close}
            >
              <IconClose size={18} color={colors.onSurface} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            Keep this story on your iConnect+ profile after 24 hours.
          </Text>

          {loading ? (
            <ActivityIndicator
              color={colors.primary}
              style={{ marginTop: 18 }}
            />
          ) : creating ? (
            <View style={styles.createBox}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Highlight name"
                placeholderTextColor={colors.outline}
                maxLength={40}
                autoFocus
                style={styles.input}
              />
              <View style={styles.createActions}>
                <Pressable
                  onPress={() => setCreating(false)}
                  disabled={busy}
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryText}>Back</Text>
                </Pressable>
                <Pressable
                  onPress={() => void createNew()}
                  disabled={busy || !title.trim()}
                  style={[
                    styles.primaryBtn,
                    (!title.trim() || busy) && styles.disabled,
                  ]}
                >
                  <Text style={styles.primaryText}>
                    {busy ? "Saving…" : "Create"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.row}
            >
              <Pressable
                onPress={() => setCreating(true)}
                style={styles.chipNew}
                accessibilityRole="button"
                accessibilityLabel="New highlight"
              >
                <View style={styles.plusCircle}>
                  <IconPlus size={20} color={colors.primary} />
                </View>
                <Text style={styles.chipLabel} numberOfLines={1}>
                  New
                </Text>
              </Pressable>
              {rows.map((h) => (
                <Pressable
                  key={h.id}
                  onPress={() => void addTo(h.id)}
                  disabled={busy}
                  style={styles.chip}
                  accessibilityRole="button"
                  accessibilityLabel={`Add to ${h.title}`}
                >
                  <View style={styles.cover}>
                    <Text style={styles.coverLetter}>
                      {(h.title || "?").slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.chipLabel} numberOfLines={1}>
                    {h.title}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {!creating ? (
            <Pressable onPress={onClose} style={styles.skip} disabled={busy}>
              <Text style={styles.skipText}>Not now</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(11,28,48,0.4)",
  },
  dismiss: { flex: 1 },
  sheet: {
    backgroundColor: colors.surfaceLowest,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 8,
    paddingHorizontal: 16,
  },
  handleRow: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
    marginBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.outlineVariant,
    marginBottom: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.onSurface,
  },
  close: { position: "absolute", right: 0, top: 8, padding: 6 },
  subtitle: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    textAlign: "center",
    marginBottom: 14,
    lineHeight: 17,
  },
  row: {
    gap: 14,
    paddingVertical: 6,
    paddingRight: 8,
  },
  chipNew: { width: 72, alignItems: "center", gap: 6 },
  chip: { width: 72, alignItems: "center", gap: 6 },
  plusCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: colors.outlineVariant,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  cover: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryFixed,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.outlineVariant,
  },
  coverLetter: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.primary,
  },
  chipLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.onSurface,
    maxWidth: 72,
    textAlign: "center",
  },
  createBox: { gap: 12, paddingVertical: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.onSurface,
    backgroundColor: colors.surface,
  },
  createActions: { flexDirection: "row", gap: 10 },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurface,
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: colors.primary,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
  disabled: { opacity: 0.45 },
  skip: { alignItems: "center", paddingVertical: 14 },
  skipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  error: {
    color: colors.error,
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
  },
});
