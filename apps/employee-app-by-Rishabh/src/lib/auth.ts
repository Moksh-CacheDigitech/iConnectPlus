import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * Prefer SecureStore on native; AsyncStorage on web (SecureStore unsupported).
 * Tokens survive app restarts / PWA reloads until explicit sign-out or storage wipe.
 */

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // ignore missing keys
  }
}

const ACCESS_TOKEN_KEY = "ess_access_token";
const REFRESH_TOKEN_KEY = "ess_refresh_token";

/** Skew before JWT `exp` when we treat access as expired (proactive refresh). */
export const ACCESS_TOKEN_EXPIRY_SKEW_MS = 30_000;

let accessTokenCache: string | null = null;
let refreshTokenCache: string | null = null;
let hydrated = false;

function decodeJwtPayload(token: string): { exp?: number } | null {
  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "=");
    if (typeof atob !== "function") return null;
    return JSON.parse(atob(padded)) as { exp?: number };
  } catch {
    return null;
  }
}

/** True when JWT `exp` is missing/unreadable or already past (with small skew). */
export function isAccessTokenExpired(
  token: string | null = accessTokenCache,
): boolean {
  if (!token) return true;
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== "number") return false;
  return payload.exp * 1000 <= Date.now() + ACCESS_TOKEN_EXPIRY_SKEW_MS;
}

export async function hydrateAuth(): Promise<void> {
  if (hydrated) return;
  try {
    accessTokenCache = await getItem(ACCESS_TOKEN_KEY);
    refreshTokenCache = await getItem(REFRESH_TOKEN_KEY);
  } catch {
    accessTokenCache = null;
    refreshTokenCache = null;
  }
  hydrated = true;
}

export function getAccessToken(): string | null {
  return accessTokenCache;
}

export function getRefreshToken(): string | null {
  return refreshTokenCache;
}

/**
 * Bearer for Authorization. Omit expired access so callers can refresh first
 * instead of sending a dead token that forces 401.
 */
export function getRequestAccessToken(): string | null {
  const token = accessTokenCache;
  if (!token || isAccessTokenExpired(token)) return null;
  return token;
}

export async function setTokens(
  accessToken: string,
  refreshToken?: string,
): Promise<void> {
  accessTokenCache = accessToken;
  await setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    refreshTokenCache = refreshToken;
    await setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export async function clearTokens(): Promise<void> {
  accessTokenCache = null;
  refreshTokenCache = null;
  await deleteItem(ACCESS_TOKEN_KEY);
  await deleteItem(REFRESH_TOKEN_KEY);
}

/** Session present if we still hold access and/or a refresh token to renew it. */
export function isAuthenticated(): boolean {
  return Boolean(accessTokenCache || refreshTokenCache);
}
