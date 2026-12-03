"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RefreshCw, Users } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ErrorBanner } from "@/components/shared/error-banner";
import { SortableTh, type SortDir } from "@/components/shared/table-sort";
import { dataTableClasses } from "@/components/shared/table-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { erpModules } from "@/config/modules";
import { isAuthenticated } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { formatApiError } from "@/services/api-client";
import {
  exportUserActivityReport,
  loadUserActivityReport,
  type UserActivityItem,
  type UserActivityReport,
} from "@/services/erp-users-activity-service";

type SortKey =
  | "name"
  | "email"
  | "status"
  | "last_login"
  | "login_count"
  | "module_count";

function monthStartIso(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

function todayIso(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatWhen(value?: string | null): string {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const MODULE_OPTIONS = erpModules
  .map((m) => ({ key: m.key, title: m.title }))
  .sort((a, b) => a.title.localeCompare(b.title));

export function ErpUsersActivityPage() {
  const authenticated = typeof window !== "undefined" ? isAuthenticated() : false;
  const [fromDate, setFromDate] = useState(monthStartIso);
  const [toDate, setToDate] = useState(todayIso);
  const [signedIn, setSignedIn] = useState<"all" | "yes" | "no">("all");
  const [channel, setChannel] = useState<"all" | "erp" | "ess">("all");
  const [status, setStatus] = useState("");
  const [moduleKey, setModuleKey] = useState("");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [report, setReport] = useState<UserActivityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(
    () => ({
      from_date: fromDate,
      to_date: toDate,
      signed_in: signedIn,
      channel,
      status: status || undefined,
      module_key: moduleKey || undefined,
      q: q || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
      page,
      page_size: pageSize,
    }),
    [
      fromDate,
      toDate,
      signedIn,
      channel,
      status,
      moduleKey,
      q,
      sortBy,
      sortDir,
      page,
    ],
  );

  const load = useCallback(async () => {
    if (!authenticated) {
      setLoading(false);
      setError("Sign in to view ERP Users activity.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setReport(await loadUserActivityReport(query));
    } catch (err) {
      setError(formatApiError(err, "Failed to load usage report"));
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [authenticated, query]);

  useEffect(() => {
    void load();
  }, [load]);

  function onSort(key: SortKey) {
    setPage(1);
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(key);
    setSortDir("asc");
  }

  async function onExport() {
    setExporting(true);
    setError(null);
    try {
      await exportUserActivityReport(query);
    } catch (err) {
      setError(formatApiError(err, "Excel export failed"));
    } finally {
      setExporting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil((report?.total ?? 0) / pageSize));
  const rows: UserActivityItem[] = report?.items ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6">
      <PageHeader
        title="ERP Users"
        description="Unique sign-ins (ERP web + ESS mobile), assigned modules, and Excel export."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 cursor-pointer gap-1.5 transition-colors duration-200"
              onClick={() => void load()}
              disabled={loading}
            >
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
              Refresh
            </Button>
            <Button
              type="button"
              className="h-9 cursor-pointer gap-1.5 transition-colors duration-200"
              onClick={() => void onExport()}
              disabled={exporting || loading}
            >
              <Download className="size-3.5" />
              {exporting ? "Exporting…" : "Export Excel"}
            </Button>
          </div>
        }
      />

      {error ? <ErrorBanner onRetry={() => void load()}>{error}</ErrorBanner> : null}

      <div className="grid gap-3 rounded-lg border border-border bg-card p-3 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <Field label="From">
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPage(1);
              setFromDate(e.target.value);
            }}
            className="h-9"
          />
        </Field>
        <Field label="To">
          <Input
            type="date"
            value={toDate}
            onChange={(e) => {
              setPage(1);
              setToDate(e.target.value);
            }}
            className="h-9"
          />
        </Field>
        <Field label="Signed in (period)">
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={signedIn}
            onChange={(e) => {
              setPage(1);
              setSignedIn(e.target.value as "all" | "yes" | "no");
            }}
          >
            <option value="all">All users</option>
            <option value="yes">Signed in</option>
            <option value="no">Not signed in</option>
          </select>
        </Field>
        <Field label="Channel">
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={channel}
            onChange={(e) => {
              setPage(1);
              setChannel(e.target.value as "all" | "erp" | "ess");
            }}
          >
            <option value="all">ERP + ESS</option>
            <option value="erp">ERP web</option>
            <option value="ess">ESS mobile</option>
          </select>
        </Field>
        <Field label="Status">
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="locked">Locked</option>
          </select>
        </Field>
        <Field label="Module">
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={moduleKey}
            onChange={(e) => {
              setPage(1);
              setModuleKey(e.target.value);
            }}
          >
            <option value="">Any module</option>
            {MODULE_OPTIONS.map((m) => (
              <option key={m.key} value={m.key}>
                {m.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Search" className="md:col-span-2 lg:col-span-2 xl:col-span-2">
          <Input
            value={q}
            placeholder="Name or email"
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            className="h-9"
          />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi
          label="Users in view"
          value={String(report?.total ?? 0)}
          icon={<Users className="size-4 text-primary" />}
        />
        <Kpi label="Signed in (period)" value={String(report?.signed_in_count ?? 0)} />
        <Kpi
          label="Not signed in (period)"
          value={String(report?.not_signed_in_count ?? 0)}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-card">
        <table className={cn(dataTableClasses.table, "min-w-[1100px]")}>
          <thead className={dataTableClasses.thead}>
            <tr>
              <SortableTh
                label="Name"
                sortKey="name"
                activeKey={sortBy}
                dir={sortDir}
                onSort={onSort}
              />
              <SortableTh
                label="Email"
                sortKey="email"
                activeKey={sortBy}
                dir={sortDir}
                onSort={onSort}
              />
              <SortableTh
                label="Status"
                sortKey="status"
                activeKey={sortBy}
                dir={sortDir}
                onSort={onSort}
              />
              <th className={dataTableClasses.th}>Modules</th>
              <SortableTh
                label="Modules #"
                sortKey="module_count"
                activeKey={sortBy}
                dir={sortDir}
                onSort={onSort}
                align="right"
              />
              <SortableTh
                label="Last login"
                sortKey="last_login"
                activeKey={sortBy}
                dir={sortDir}
                onSort={onSort}
              />
              <th className={dataTableClasses.th}>In period</th>
              <SortableTh
                label="Logins"
                sortKey="login_count"
                activeKey={sortBy}
                dir={sortDir}
                onSort={onSort}
                align="right"
              />
              <th className={dataTableClasses.th}>ERP / ESS</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-3 py-8 text-center text-sm text-muted-foreground"
                >
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-3 py-8 text-center text-sm text-muted-foreground"
                >
                  No users match these filters.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.user_id} className={dataTableClasses.tr}>
                  <td className={dataTableClasses.td}>
                    <div className="font-medium text-foreground">
                      {row.display_name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {row.user_type}
                    </div>
                  </td>
                  <td className={cn(dataTableClasses.td, "font-mono text-xs")}>
                    {row.email}
                  </td>
                  <td className={dataTableClasses.td}>
                    <span className="capitalize">{row.status}</span>
                  </td>
                  <td className={cn(dataTableClasses.td, "max-w-[220px]")}>
                    <span className="line-clamp-2 text-xs text-muted-foreground">
                      {row.module_keys.length
                        ? row.module_keys.join(", ")
                        : "—"}
                    </span>
                  </td>
                  <td className={cn(dataTableClasses.td, "text-right tabular-nums")}>
                    {row.module_count}
                  </td>
                  <td className={cn(dataTableClasses.td, "text-xs tabular-nums")}>
                    {formatWhen(row.last_login_at)}
                  </td>
                  <td className={dataTableClasses.td}>
                    {row.signed_in_in_period ? (
                      <span className="text-emerald-700">Yes</span>
                    ) : (
                      <span className="text-muted-foreground">No</span>
                    )}
                  </td>
                  <td className={cn(dataTableClasses.td, "text-right tabular-nums")}>
                    {row.login_count}
                  </td>
                  <td className={cn(dataTableClasses.td, "text-xs tabular-nums")}>
                    {row.erp_login_count} / {row.ess_login_count}
                    {row.unknown_login_count > 0
                      ? ` (+${row.unknown_login_count} unk)`
                      : ""}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          Page {page} of {totalPages}
          {report ? ` · ${report.total} users` : null}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-8 cursor-pointer"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-8 cursor-pointer"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Kpi({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}
