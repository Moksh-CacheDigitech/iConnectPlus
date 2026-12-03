import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";

/**
 * Read a local ImagePicker / camera URI as base64 for ESS feed/story uploads.
 * Web PWA often returns ``blob:`` / ``http(s):`` URIs that FileSystem cannot open.
 */
export async function readLocalMediaAsBase64(uri: string): Promise<string> {
  const cleaned = (uri || "").trim();
  if (!cleaned) {
    throw new Error("No media selected");
  }

  if (Platform.OS === "web") {
    const response = await fetch(cleaned);
    if (!response.ok) {
      throw new Error("Could not read the selected media");
    }
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  return FileSystem.readAsStringAsync(cleaned, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

/** Force a safe upload name — ImagePicker often keeps .HEIC even after JPEG re-encode. */
export function normalizeFeedMediaFileName(
  fileName: string | null | undefined,
  mediaType: "image" | "video",
): string {
  const raw = (fileName || "").trim().replace(/\\/g, "/");
  const base = raw.split("/").pop() || "";
  const stem = base.replace(/\.[^.]+$/, "").replace(/[^\w.\-()+ ]+/g, "_").trim() ||
    (mediaType === "video" ? "video" : "photo");
  if (mediaType === "video") {
    const ext = base.includes(".") ? base.slice(base.lastIndexOf(".")).toLowerCase() : "";
    if ([".mp4", ".mov", ".m4v", ".webm"].includes(ext)) {
      return `${stem}${ext}`;
    }
    return `${stem}.mp4`;
  }
  return `${stem}.jpg`;
}
