"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatApiError } from "@/services/api-client";
import {
  loadEssAdminIntegration,
  rotateEssAdminIntegrationKey,
  type EssAdminIntegration,
} from "@/services/employee-app-admin-service";

export function EmployeeAppIntegrationPage() {
  const [data, setData] = useState<EssAdminIntegration | null>(null);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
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

  async function rotate() {
    if (
      !window.confirm(
        "Rotate the ESS integration API key? Existing HRMS consumers must be updated.",
      )
    ) {
      return;
    }
    setRotating(true);
    setError(null);
    try {
      const res = await rotateEssAdminIntegrationKey();
      setData(res);
      setFreshKey(res.api_key ?? null);
    } catch (err) {
      setError(formatApiError(err, "Rotate failed"));
    } finally {
      setRotating(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Integration"
        description="HRMS pull API key and endpoint list. Header: X-ESS-Integration-Key."
        actions={
          <Button
            type="button"
            size="sm"
            className="cursor-pointer transition-colors duration-200"
            disabled={rotating || loading}
            onClick={() => void rotate()}
          >
            {rotating ? "Rotating…" : data?.has_api_key ? "Rotate key" : "Create key"}
          </Button>
        }
      />

      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="space-y-3 rounded-md border border-border bg-card p-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            API key
          </p>
          <p className="mt-1 font-mono text-sm text-foreground">
            {loading ? "…" : data?.has_api_key ? data.api_key_masked || "••••" : "Not configured"}
          </p>
        </div>
        {freshKey ? (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2">
            <p className="text-xs font-medium text-amber-900 dark:text-amber-100">
              Copy now — shown once
            </p>
            <p className="mt-1 break-all font-mono text-sm">{freshKey}</p>
          </div>
        ) : null}
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Auth header
          </p>
          <p className="mt-1 font-mono text-sm">{data?.auth_header ?? "X-ESS-Integration-Key"}</p>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Endpoints
          </p>
          <ul className="space-y-1 font-mono text-xs text-foreground">
            {(data?.endpoints ?? []).map((ep) => (
              <li key={ep}>{ep}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
