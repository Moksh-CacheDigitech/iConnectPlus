import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { IconPlay } from "@/components/icons";
import { resolveFeedMediaUri } from "@/lib/feed-media";
import { colors } from "@/theme/colors";
import type { EssFeedMediaItem } from "@/types/api";

type Props = {
  item: EssFeedMediaItem | null | undefined;
  multi?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Square Instagram-style grid thumbnail (image cover; video shows play badge). */
export function FeedThumb({ item, multi = false, style }: Props) {
  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUri(null);
    setError(false);
    if (!item?.url) {
      setError(true);
      return;
    }
    resolveFeedMediaUri(item.url, item.id)
      .then((resolved) => {
        if (!cancelled) setUri(resolved);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [item?.id, item?.url]);

  return (
    <View style={[styles.box, style]}>
      {error || !item ? (
        <View style={styles.fallback} />
      ) : !uri ? (
        <View style={styles.fallback}>
          <ActivityIndicator color={colors.primary} size="small" />
        </View>
      ) : (
        <Image
          source={{ uri }}
          style={styles.image}
          resizeMode="cover"
          accessibilityLabel="Post thumbnail"
        />
      )}
      {item?.media_type === "video" ? (
        <View style={styles.badge}>
          <IconPlay size={12} color="#fff" />
        </View>
      ) : null}
      {multi ? <View style={styles.multiDot} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: colors.surfaceLow,
    overflow: "hidden",
  },
  image: { width: "100%", height: "100%" },
  fallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceLow,
  },
  badge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  multiDot: {
    position: "absolute",
    top: 6,
    left: 6,
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: "#fff",
    opacity: 0.9,
  },
});
