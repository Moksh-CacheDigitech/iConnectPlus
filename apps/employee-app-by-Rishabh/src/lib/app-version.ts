import Constants from "expo-constants";
import { Platform } from "react-native";

export type AppPlatform = "ios" | "android" | "web";

export type LocalAppVersion = {
  platform: AppPlatform;
  /** Marketing / CFBundleShortVersionString / versionName (semver-ish). */
  version: string;
  /** Native build number / versionCode, or web build stamp. */
  build: string;
  isNativeStore: boolean;
};

function resolvePlatform(): AppPlatform {
  if (Platform.OS === "ios") return "ios";
  if (Platform.OS === "android") return "android";
  return "web";
}

/**
 * Current installed app identity for force-update comparison.
 * Prefers native system version; falls back to app.json / Expo config.
 */
export function getLocalAppVersion(): LocalAppVersion {
  const platform = resolvePlatform();
  const expoVersion =
    Constants.expoConfig?.version ??
    Constants.nativeAppVersion ??
    "0.0.0";
  const nativeVersion = Constants.nativeAppVersion?.trim() || expoVersion;
  const nativeBuild = Constants.nativeBuildVersion?.trim() || "";
  const webBuild =
    process.env.EXPO_PUBLIC_WEB_BUILD?.trim() ||
    Constants.expoConfig?.extra?.webBuild?.toString()?.trim() ||
    expoVersion;

  if (platform === "web") {
    return {
      platform,
      version: expoVersion,
      build: webBuild,
      isNativeStore: false,
    };
  }

  return {
    platform,
    version: nativeVersion || expoVersion,
    build: nativeBuild,
    isNativeStore: true,
  };
}

export function parseSemver(value: string | null | undefined): [number, number, number] | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const core = raw.split("+", 1)[0].split("-", 1)[0];
  const parts = core.split(".");
  const nums: number[] = [];
  for (const part of parts.slice(0, 3)) {
    if (!/^\d+$/.test(part)) return null;
    nums.push(Number(part));
  }
  while (nums.length < 3) nums.push(0);
  return [nums[0], nums[1], nums[2]];
}

export function versionLessThan(
  current: string | null | undefined,
  minimum: string | null | undefined,
): boolean {
  const cur = parseSemver(current);
  const min = parseSemver(minimum);
  if (!cur || !min) return false;
  for (let i = 0; i < 3; i += 1) {
    if (cur[i] < min[i]) return true;
    if (cur[i] > min[i]) return false;
  }
  return false;
}

export function buildLessThan(
  current: string | null | undefined,
  minimum: string | null | undefined,
): boolean {
  const minRaw = (minimum ?? "").trim();
  const curRaw = (current ?? "").trim();
  if (!minRaw || !curRaw) return false;
  if (/^\d+$/.test(minRaw) && /^\d+$/.test(curRaw)) {
    return Number(curRaw) < Number(minRaw);
  }
  return curRaw < minRaw;
}
