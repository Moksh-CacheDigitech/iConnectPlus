import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  EssAttendance,
  EssAttendanceSummary,
  EssLeaveBalance,
  EssLeaveRequest,
  EssLeaveType,
  HrmsLeaveBalance,
} from "@/types/api";

const PREFIX = "ess.snapshot.v1.";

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

/** Warm local snapshot right after login so first paint is instant. */
export async function prefetchEssSnapshots(employeeId: string): Promise<void> {
  if (!employeeId) return;
  const { essService } = await import("@/services/ess-service");
  const monthKey = new Date().toISOString().slice(0, 7);
  try {
    const [att, unread, types, balances, requests, summary] = await Promise.all([
      essService.attendance(),
      essService.notificationUnreadCount(),
      essService.leaveTypes(),
      essService.leaveBalances(),
      essService.leaveRequests(),
      essService.attendanceSummary(monthKey),
    ]);
    const attendance = att.data ?? [];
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
