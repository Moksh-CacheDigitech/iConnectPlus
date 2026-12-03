import {
  useEffect,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AppModal,
  Avatar,
} from "@/components/ui";
import { IconClose } from "@/components/icons";
import { ApiClientError } from "@/services/api-client";
import { essService } from "@/services/ess-service";
import { colors } from "@/theme/colors";
import { formatRelativeShort } from "@/utils/datetime";
import type { EssFeedLike, EssFeedPost } from "@/types/api";

type Props = {
  post: EssFeedPost | null;
  visible: boolean;
  onClose: () => void;
};

export function FeedLikesSheet({ post, visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<EssFeedLike[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !post) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    essService
      .feedLikes(post.id)
      .then((res) => {
        if (!cancelled) setRows(res.data ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          setRows([]);
          setError(err instanceof ApiClientError ? err.message : "Failed to load");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, post?.id]);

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
            { paddingBottom: Math.max(12, insets.bottom + 8) },
          ]}
        >
          <View style={styles.handleRow}>
            <View style={styles.handle} />
            <Text style={styles.title}>Likes</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close likes"
              style={styles.close}
            >
              <IconClose size={18} color={colors.onSurface} />
            </Pressable>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
          ) : (
            <FlatList
              data={rows}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              ListEmptyComponent={
                <Text style={styles.empty}>
                  {error ? error : "No likes yet."}
                </Text>
              }
              renderItem={({ item }) => (
                <View style={styles.row}>
                  <Avatar name={item.employee_name} size="sm" />
                  <View style={styles.rowBody}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {item.employee_name}
                    </Text>
                    {item.employee_code ? (
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {item.employee_code}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.rowTime}>
                    {formatRelativeShort(item.created_at)}
                  </Text>
                </View>
              )}
            />
          )}

          {error && rows.length ? (
            <Text style={styles.error}>{error}</Text>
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
    backgroundColor: "rgba(11,28,48,0.35)",
  },
  dismiss: { flex: 1 },
  sheet: {
    maxHeight: "72%",
    backgroundColor: colors.surfaceLowest,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 8,
  },
  handleRow: {
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 8,
    minHeight: 40,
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
  close: {
    position: "absolute",
    right: 14,
    top: 10,
    padding: 6,
  },
  list: { paddingHorizontal: 14, paddingBottom: 8, flexGrow: 1 },
  empty: {
    textAlign: "center",
    color: colors.onSurfaceVariant,
    marginTop: 28,
    fontSize: 13,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowName: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onSurface,
  },
  rowMeta: {
    marginTop: 2,
    fontSize: 11,
    color: colors.onSurfaceVariant,
  },
  rowTime: {
    fontSize: 11,
    color: colors.onSurfaceVariant,
  },
  error: {
    color: colors.error,
    fontSize: 12,
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
});
