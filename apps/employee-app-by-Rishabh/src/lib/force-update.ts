import * as Linking from "expo-linking";
import { Platform } from "react-native";
import {
  buildLessThan,
  getLocalAppVersion,
  versionLessThan,
  type LocalAppVersion,
} from "@/lib/app-version";

export type EssAppVersionPolicy = {
  min_version: string;
  latest_version: string;
  min_ios_build: string;
  min_android_version_code: string;
  min_web_build: string;
  force_web_update: boolean;
  ios_store_url: string;
  android_store_url: string;
  message: string;
  package_ios: string;
  package_android: string;
};

export type ForceUpdateDecision = {
  /** Hard block — app must not be usable until updated. */
  required: boolean;
  /** Soft prompt (PWA) — dismissible. */
  soft: boolean;
  message: string;
  storeUrl: string | null;
  local: LocalAppVersion;
  policy: EssAppVersionPolicy | null;
};

const DEFAULT_IOS_STORE = "https://apps.apple.com/app/id6838875125";
const DEFAULT_ANDROID_STORE =
  "https://play.google.com/store/apps/details?id=com.iconnectplusin.employeeportal";

export function resolveStoreUrl(
  policy: EssAppVersionPolicy | null,
  platform: LocalAppVersion["platform"],
): string | null {
  if (platform === "ios") {
    return policy?.ios_store_url?.trim() || DEFAULT_IOS_STORE;
  }
  if (platform === "android") {
    return policy?.android_store_url?.trim() || DEFAULT_ANDROID_STORE;
  }
  return null;
}

/**
 * Decide hard/soft update from server policy + local install.
 * Fail-open when policy is null (API unreachable) — do not lock users out offline.
 */
export function evaluateForceUpdate(
  policy: EssAppVersionPolicy | null,
  local: LocalAppVersion = getLocalAppVersion(),
): ForceUpdateDecision {
  const message =
    policy?.message?.trim() || "Please update the app to continue.";
  const storeUrl = resolveStoreUrl(policy, local.platform);

  if (!policy) {
    return {
      required: false,
      soft: false,
      message,
      storeUrl,
      local,
      policy: null,
    };
  }

  const belowSemver = versionLessThan(local.version, policy.min_version);
  const belowLatest =
    !!policy.latest_version &&
    versionLessThan(local.version, policy.latest_version);

  if (local.platform === "ios") {
    const belowBuild = buildLessThan(local.build, policy.min_ios_build);
    const required = belowSemver || belowBuild;
    return {
      required,
      soft: !required && belowLatest,
      message,
      storeUrl,
      local,
      policy,
    };
  }

  if (local.platform === "android") {
    const belowBuild = buildLessThan(
      local.build,
      policy.min_android_version_code,
    );
    const required = belowSemver || belowBuild;
    return {
      required,
      soft: !required && belowLatest,
      message,
      storeUrl,
      local,
      policy,
    };
  }

  // PWA / web — soft by default; hard only when ESS_FORCE_WEB_UPDATE.
  const belowWebBuild = buildLessThan(local.build, policy.min_web_build);
  const outdated = belowSemver || belowWebBuild || belowLatest;
  const required =
    policy.force_web_update && (belowSemver || belowWebBuild);
  return {
    required,
    soft: !required && outdated,
    message,
    storeUrl: null,
    local,
    policy,
  };
}

export async function openStoreOrReload(
  decision: ForceUpdateDecision,
): Promise<void> {
  if (decision.local.platform === "web") {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
    return;
  }
  const url = decision.storeUrl;
  if (!url) return;
  try {
    const can = await Linking.canOpenURL(url);
    if (can) {
      await Linking.openURL(url);
      return;
    }
  } catch {
    // fall through
  }
  // Deep-link fallbacks when https product page fails on device.
  if (Platform.OS === "android") {
    await Linking.openURL(
      "market://details?id=com.iconnectplusin.employeeportal",
    );
  } else if (Platform.OS === "ios") {
    await Linking.openURL("itms-apps://apps.apple.com/app/id6838875125");
  }
}
