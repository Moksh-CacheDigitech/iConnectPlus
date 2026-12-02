/** ERP Users — sign-in & module usage report client. */

import { apiClient, downloadApiFile } from "@/services/api-client";

export type UserActivityItem = {
  user_id: string;
  email: string;
  display_name: string;
  status: string;
  user_type: string;
  last_login_at?: string | null;
  module_keys: string[];
  module_count: number;
  signed_in_in_period: boolean;
  login_count: number;
  erp_login_count: number;
  ess_login_count: number;
  unknown_login_count: number;
  first_login_in_period?: string | null;
  last_login_in_period?: string | null;
};

export type UserActivityReport = {
  items: UserActivityItem[];
  total: number;
  signed_in_count: number;
  not_signed_in_count: number;
  from_date: string;
  to_date: string;
};

export type UserActivityQuery = {
  from_date?: string;
  to_date?: string;
  signed_in?: "all" | "yes" | "no";
  channel?: "all" | "erp" | "ess";
  status?: string;
  q?: string;
  module_key?: string;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
  page?: number;
  page_size?: number;
};

function queryParams(q: UserActivityQuery) {
  return {
    from_date: q.from_date,
    to_date: q.to_date,
    signed_in: q.signed_in && q.signed_in !== "all" ? q.signed_in : undefined,
    channel: q.channel && q.channel !== "all" ? q.channel : undefined,
    status: q.status?.trim() || undefined,
    q: q.q?.trim() || undefined,
    module_key: q.module_key?.trim() || undefined,
    sort_by: q.sort_by,
    sort_dir: q.sort_dir,
    page: q.page,
    page_size: q.page_size,
  };
}

export async function loadUserActivityReport(
  query: UserActivityQuery,
): Promise<UserActivityReport> {
  const res = await apiClient<UserActivityReport>("/users/activity-report", {
    query: queryParams(query),
  });
  return (
    res.data ?? {
      items: [],
      total: 0,
      signed_in_count: 0,
      not_signed_in_count: 0,
      from_date: query.from_date ?? "",
      to_date: query.to_date ?? "",
    }
  );
}

export async function exportUserActivityReport(
  query: UserActivityQuery,
): Promise<void> {
  await downloadApiFile(
    "/users/activity-report/export.xlsx",
    queryParams(query),
    "erp-users-activity.xlsx",
  );
}
