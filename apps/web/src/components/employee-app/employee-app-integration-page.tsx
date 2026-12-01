"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatApiError } from "@/services/api-client";
import {
  loadEssAdminIntegration,
  rotateEssAdminIntegrationKey,
  testEssAdminIntegration,
  type EssAdminIntegration,
  type EssAdminIntegrationTest,
  type EssIntegrationResource,
} from "@/services/employee-app-admin-service";
import { getApiUrl, resolveApiUrl } from "@/utils/env";

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="cursor-pointer transition-colors duration-200"
      onClick={() => {
        void copyText(value).then((ok) => {
          if (!ok) return;
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        });
      }}
    >
      {copied ? <Check className="mr-1.5 size-3.5" /> : <Copy className="mr-1.5 size-3.5" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

function buildCurl(baseUrl: string, resource: EssIntegrationResource, opts: {
  apiKeyPlaceholder: string;
  tenantId: string;
  tenantHeader: string;
}): string {
  const url = `${baseUrl.replace(/\/+$/, "")}${resource.path}`;
  const query =
    resource.id === "attendance"
      ? "?page=1&page_size=100&updated_since=2026-01-01T00:00:00Z"
      : resource.incremental
        ? "?page=1&page_size=100&updated_since=2026-01-01T00:00:00Z"
        : "";
  const lines = [
    `curl -sS -X ${resource.method} \\`,
    `  -H "X-ESS-Integration-Key: ${opts.apiKeyPlaceholder}" \\`,
    `  -H "${opts.tenantHeader}: ${opts.tenantId}" \\`,
    `  "${url}${query}"`,
  ];
  return lines.join("\n");
}

export function EmployeeAppIntegrationPage() {
  const [data, setData] = useState<EssAdminIntegration | null>(null);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [apiBase, setApiBase] = useState("");
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<EssAdminIntegrationTest | null>(null);
  const [selectedResourceId, setSelectedResourceId] = useState("health");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const base = await resolveApiUrl();
      setApiBase(base || getApiUrl());
      setData(await loadEssAdminIntegration());
    } catch (err) {
      setError(formatApiError(err, "Failed to load integration settings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const integrationBase = useMemo(() => {
    const path = data?.base_path || "/api/v1/ess/integration";
    if (path.startsWith("http")) return path;
    const base = (apiBase || getApiUrl()).replace(/\/+$/, "");
    if (base.endsWith("/api/v1")) {
      return `${base.slice(0, -"/api/v1".length)}${path}`;
    }
    return `${base}${path}`;
  }, [apiBase, data?.base_path]);

  const resources = data?.resources ?? [];
  const selected =
    resources.find((r) => r.id === selectedResourceId) ?? resources[0] ?? null;

  const hrmsManifest = useMemo(() => {
    if (!data) return "";
    return JSON.stringify(
      {
        base_url: integrationBase,
        auth_header: data.auth_header,
        tenant_header: data.tenant_header,
        tenant_id: data.tenant_id,
        api_key: freshKey || "<paste-key-from-create-or-vault>",
        resources: (data.resources ?? []).map((r) => ({
          id: r.id,
          method: r.method,
          url: `${integrationBase}${r.path}`,
          filters: r.filters,
          fields: r.fields,
          incremental: r.incremental,
        })),
        sync: {
          match_on: "employee_code",
          incremental_param: "updated_since",
          page_param: "page",
          page_size_param: "page_size",
          max_page_size: 500,
        },
      },
      null,
      2,
    );
  }, [data, freshKey, integrationBase]);

  async function rotate() {
    if (
      !window.confirm(
        "Create or rotate the ESS integration API key? Existing HRMS consumers must be updated with the new key.",
      )
    ) {
      return;
    }
    setRotating(true);
    setError(null);
    setNotice(null);
    setTestResult(null);
    try {
      const res = await rotateEssAdminIntegrationKey();
      setData(res);
      setFreshKey(res.api_key ?? null);
      setNotice(res.message || "API key created. Copy it now — it is shown only once.");
    } catch (err) {
      setError(formatApiError(err, "Rotate failed"));
    } finally {
      setRotating(false);
    }
  }

  async function runTest() {
    setTesting(true);
    setError(null);
    setNotice(null);
    setTestResult(null);
    try {
      const result = await testEssAdminIntegration();
      setTestResult(result);
      setNotice(
        result.ok
          ? `Connection OK · punches today ${result.sample.punches_today} · open leave ${result.sample.open_leave_requests}`
          : "Connection test failed",
      );
    } catch (err) {
      setError(formatApiError(err, "Connection test failed"));
    } finally {
      setTesting(false);
    }
  }

  const keyPlaceholder = freshKey || "$ESS_INTEGRATION_KEY";

  return (
    <div className="space-y-4">
      <PageHeader
        title="Integration"
        description="Issue a pull API key so an independent HRMS can read ESS attendance and requests and update itself."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="cursor-pointer transition-colors duration-200"
              disabled={loading}
              onClick={() => void load()}
            >
              <RefreshCw className={`mr-1.5 size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="cursor-pointer transition-colors duration-200"
              disabled={testing || loading || !data?.has_api_key}
              onClick={() => void runTest()}
            >
              {testing ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <PlugZap className="mr-1.5 size-3.5" />
              )}
              Test connection
            </Button>
            <Button
              type="button"
              size="sm"
              className="cursor-pointer transition-colors duration-200"
              disabled={rotating || loading}
              onClick={() => void rotate()}
            >
              <KeyRound className="mr-1.5 size-3.5" />
              {rotating ? "Working…" : data?.has_api_key ? "Rotate key" : "Create key"}
            </Button>
          </div>
        }
      />

      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-border bg-card px-3 py-3 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <ShieldCheck
              className={`size-3.5 ${data?.has_api_key ? "text-emerald-600" : "text-muted-foreground"}`}
            />
            {loading ? "…" : data?.has_api_key ? "Key configured" : "Not configured"}
          </p>
        </div>
        <div className="rounded-md border border-border bg-card px-3 py-3 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Auth header
          </p>
          <p className="mt-1 font-mono text-sm text-foreground">
            {data?.auth_header ?? "X-ESS-Integration-Key"}
          </p>
        </div>
        <div className="rounded-md border border-border bg-card px-3 py-3 shadow-sm sm:col-span-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Base URL
              </p>
              <p className="mt-1 break-all font-mono text-sm text-foreground">
                {loading ? "…" : integrationBase || "—"}
              </p>
            </div>
            {integrationBase ? <CopyButton value={integrationBase} /> : null}
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-md border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">API key</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Stored encrypted as tenant setting. Independent HRMS authenticates with this header
              value — no JWT.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-sm text-foreground">
            {loading ? "…" : data?.has_api_key ? data.api_key_masked || "••••" : "Not configured"}
          </p>
        </div>
        {freshKey ? (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-amber-900">Copy now — shown once</p>
              <CopyButton value={freshKey} label="Copy key" />
            </div>
            <p className="mt-1 break-all font-mono text-sm text-foreground">{freshKey}</p>
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Tenant ID
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="break-all font-mono text-xs text-foreground">
                {data?.tenant_id || "—"}
              </p>
              {data?.tenant_id ? <CopyButton value={data.tenant_id} label="Copy" /> : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Optional header{" "}
              <span className="font-mono">{data?.tenant_header ?? "X-Tenant-Id"}</span> speeds
              key lookup.
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Match key for HRMS
            </p>
            <p className="mt-1 font-mono text-sm text-foreground">employee_code</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Soft-deleted ESS rows are never returned. Use{" "}
              <span className="font-mono">updated_since</span> for incremental sync.
            </p>
          </div>
        </div>
      </div>

      {testResult ? (
        <div className="rounded-md border border-border bg-card p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Last connection test</h2>
          <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Service</dt>
              <dd className="font-mono text-foreground">{testResult.health.service}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Checked at</dt>
              <dd className="font-mono text-foreground">{testResult.health.checked_at}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Sample</dt>
              <dd className="text-foreground">
                punches {testResult.sample.punches_today} · leave{" "}
                {testResult.sample.open_leave_requests}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">{testResult.hint}</p>
        </div>
      ) : null}

      <div className="space-y-3 rounded-md border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Pull endpoints</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              HRMS polls these read-only routes to update its own attendance and request data.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-2 py-2 font-medium">Resource</th>
                <th className="px-2 py-2 font-medium">Method</th>
                <th className="px-2 py-2 font-medium">Path</th>
                <th className="px-2 py-2 font-medium">Filters</th>
                <th className="px-2 py-2 font-medium">Incremental</th>
              </tr>
            </thead>
            <tbody>
              {resources.map((row) => (
                <tr
                  key={row.id}
                  className={`cursor-pointer border-b border-border/70 transition-colors duration-200 hover:bg-muted/50 ${
                    selected?.id === row.id ? "bg-muted/60" : ""
                  }`}
                  onClick={() => setSelectedResourceId(row.id)}
                >
                  <td className="px-2 py-2 font-medium text-foreground">{row.id}</td>
                  <td className="px-2 py-2 font-mono text-xs">{row.method}</td>
                  <td className="px-2 py-2 font-mono text-xs">{row.path}</td>
                  <td className="px-2 py-2 font-mono text-xs text-muted-foreground">
                    {row.filters.length ? row.filters.join(", ") : "—"}
                  </td>
                  <td className="px-2 py-2 text-xs">{row.incremental ? "updated_since" : "—"}</td>
                </tr>
              ))}
              {!loading && resources.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-2 py-4 text-sm text-muted-foreground">
                    No resources returned from API.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {selected ? (
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-md border border-border/80 bg-muted/30 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Response fields · {selected.id}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{selected.description}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {selected.fields.map((field) => (
                  <li
                    key={field}
                    className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground"
                  >
                    {field}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-md border border-border/80 bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Example curl
                </p>
                <CopyButton
                  value={buildCurl(integrationBase, selected, {
                    apiKeyPlaceholder: keyPlaceholder,
                    tenantId: data?.tenant_id || "<tenant-uuid>",
                    tenantHeader: data?.tenant_header || "X-Tenant-Id",
                  })}
                  label="Copy curl"
                />
              </div>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-foreground">
                {buildCurl(integrationBase, selected, {
                  apiKeyPlaceholder: keyPlaceholder,
                  tenantId: data?.tenant_id || "<tenant-uuid>",
                  tenantHeader: data?.tenant_header || "X-Tenant-Id",
                })}
              </pre>
            </div>
          </div>
        ) : null}
      </div>

      <div className="space-y-3 rounded-md border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">HRMS config manifest</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Paste into the independent HRMS connector settings. Replace the api_key placeholder
              with the value copied above.
            </p>
          </div>
          {hrmsManifest ? <CopyButton value={hrmsManifest} label="Copy JSON" /> : null}
        </div>
        <pre className="max-h-72 overflow-auto rounded-md border border-border bg-muted/20 p-3 font-mono text-[11px] leading-relaxed text-foreground">
          {loading ? "…" : hrmsManifest || "—"}
        </pre>
        <ol className="list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
          {(data?.sync_guidance ?? []).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
