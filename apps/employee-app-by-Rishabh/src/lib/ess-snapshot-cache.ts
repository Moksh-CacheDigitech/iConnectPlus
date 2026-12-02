import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  EssAttendance,
  EssAttendanceSummary,
  EssFeedPost,
  EssLeaveBalance,
  EssLeaveRequest,
  EssLeaveType,
  EssStoryTrayAuthor,
  HrmsLeaveBalance,
} from "@/types/api";

const PREFIX = "ess.snapshot.v1.";

/** Soft cap — not a permanent archive. */
export const FEED_SNAPSHOT_POST_CAP = 60;
/** Stories are ephemeral; drop tray rows older than this on read/write. */
export const STORY_SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;

export type EssHomeSnapshot = {
  attendance: EssAttendance[];
  unreadCount: number;
  savedAt: string;
};

export type EssLeaveSnapshot = {
  types: EssLeaveType[];
  balances: EssLeaveBalance[];
  requests: EssLeaveRequest[];
  hrmsBalances: HrmsLeaveBalance[];
  savedAt: string;
};

export type EssAttendanceSnapshot = {
  attendance: EssAttendance[];
  summary: EssAttendanceSummary | null;
  savedAt: string;
};

export type EssFeedSnapshot = {
  posts: EssFeedPost[];
  storyAuthors: EssStoryTrayAuthor[];
  savedAt: string;
};

function key(scope: string, employeeId: string) {
  return `${PREFIX}${scope}.${employeeId || "anon"}`;
}

async function readJson<T>(storageKey: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeJson(storageKey: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    /* quota / private mode */
  }
}

export async function getHomeSnapshot(employeeId: string) {
  return readJson<EssHomeSnapshot>(key("home", employeeId));
}

export async function setHomeSnapshot(
  employeeId: string,
  data: Omit<EssHomeSnapshot, "savedAt">,
) {
  await writeJson(key("home", employeeId), {
    ...data,
    savedAt: new Date().toISOString(),
  });
}

export async function getLeaveSnapshot(employeeId: string) {
  return readJson<EssLeaveSnapshot>(key("leave", employeeId));
}

export async function setLeaveSnapshot(
  employeeId: string,
  data: Omit<EssLeaveSnapshot, "savedAt">,
) {
  await writeJson(key("leave", employeeId), {
    ...data,
    savedAt: new Date().toISOString(),
  });
}

export async function getAttendanceSnapshot(employeeId: string) {
  return readJson<EssAttendanceSnapshot>(key("attendance", employeeId));
}

export async function setAttendanceSnapshot(
  employeeId: string,
  data: Omit<EssAttendanceSnapshot, "savedAt">,
) {
  await writeJson(key("attendance", employeeId), {
    ...data,
    savedAt: new Date().toISOString(),
  });
}

/** Keep network page first; append older cached posts not in the fresh page. */
export function mergeFeedPosts(
  fresh: EssFeedPost[],
  previous: EssFeedPost[],
  cap = FEED_SNAPSHOT_POST_CAP,
): EssFeedPost[] {
  const seen = new Set<string>();
  const out: EssFeedPost[] = [];
  for (const post of fresh) {
    if (!post?.id || seen.has(post.id)) continue;
    seen.add(post.id);
    out.push(post);
  }
  for (const post of previous) {
    if (out.length >= cap) break;
    if (!post?.id || seen.has(post.id)) continue;
    seen.add(post.id);
    out.push(post);
  }
  return out.slice(0, cap);
}

export function filterFreshStoryAuthors(
  authors: EssStoryTrayAuthor[],
  nowMs = Date.now(),
): EssStoryTrayAuthor[] {
  const cutoff = nowMs - STORY_SNAPSHOT_TTL_MS;
  return authors.filter((author) => {
    const ts = Date.parse(author.latest_published_at);
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

export async function getFeedSnapshot(employeeId: string) {
  const snap = await readJson<EssFeedSnapshot>(key("feed", employeeId));
  if (!snap) return null;
  return {
    ...snap,
    posts: Array.isArray(snap.posts)
      ? snap.posts.slice(0, FEED_SNAPSHOT_POST_CAP)
      : [],
    storyAuthors: filterFreshStoryAuthors(
      Array.isArray(snap.storyAuthors) ? snap.storyAuthors : [],
    ),
  } satisfies EssFeedSnapshot;
}

export async function setFeedSnapshot(
  employeeId: string,
  data: Omit<EssFeedSnapshot, "savedAt">,
) {
  await writeJson(key("feed", employeeId), {
    posts: mergeFeedPosts(data.posts, [], FEED_SNAPSHOT_POST_CAP),
    storyAuthors: filterFreshStoryAuthors(data.storyAuthors),
    savedAt: new Date().toISOString(),
  } satisfies EssFeedSnapshot);
}

/** Drop local snapshots for this employee (call on sign-out). */
export async function clearEssSnapshots(employeeId: string): Promise<void> {
  if (!employeeId) return;
  try {
    await AsyncStorage.multiRemove([
      key("home", employeeId),
      key("leave", employeeId),
      key("attendance", employeeId),
      key("feed", employeeId),
    ]);
  } catch {
    /* ignore */
  }
}

/** Warm local snapshot right after login so first paint is instant. */
export async function prefetchEssSnapshots(employeeId: string): Promise<void> {
  if (!employeeId) return;
  const { essService } = await import("@/services/ess-service");
  const monthKey = new Date().toISOString().slice(0, 7);
  try {
    const [att, unread, types, balances, requests, summary, feed, tray] =
      await Promise.all([
        essService.attendance(),
        essService.notificationUnreadCount(),
        essService.leaveTypes(),
        essService.leaveBalances(),
        essService.leaveRequests(),
        essService.attendanceSummary(monthKey),
        essService.feedPosts({ limit: 30 }),
        essService.storyTray(),
      ]);
    const attendance = att.data ?? [];
    const prevFeed = await getFeedSnapshot(employeeId);
    await Promise.all([
      setHomeSnapshot(employeeId, {
        attendance,
        unreadCount: unread.data?.unread_count ?? 0,
      }),
      setAttendanceSnapshot(employeeId, {
        attendance,
        summary: summary.data ?? null,
      }),
      setLeaveSnapshot(employeeId, {
        types: types.data ?? [],
        balances: balances.data ?? [],
        requests: requests.data ?? [],
        hrmsBalances: [],
      }),
      setFeedSnapshot(employeeId, {
        posts: mergeFeedPosts(feed.data ?? [], prevFeed?.posts ?? []),
        storyAuthors: tray.data ?? [],
      }),
    ]);
    if ((balances.data ?? []).length === 0) {
      try {
        const hrms = await essService.hrmsProfile();
        const prev = await getLeaveSnapshot(employeeId);
        await setLeaveSnapshot(employeeId, {
          types: prev?.types ?? types.data ?? [],
          balances: prev?.balances ?? balances.data ?? [],
          requests: prev?.requests ?? requests.data ?? [],
          hrmsBalances: hrms.data?.leave_balances ?? [],
        });
      } catch {
        /* optional */
      }
    }
  } catch {
    /* keep prior cache */
  }
}
