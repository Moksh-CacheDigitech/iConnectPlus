"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatApiError } from "@/services/api-client";
import {
  loadEssAdminFeatureFlags,
  saveEssAdminFeatureFlags,
  type EssAdminFeatureFlags,
} from "@/services/employee-app-admin-service";

export function EmployeeAppFlagsPage() {
  const [data, setData] = useState<EssAdminFeatureFlags | null>(null);
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadEssAdminFeatureFlags();
      setData(res);
      setDraft(Object.fromEntries(res.flags.map((f) => [f.key, f.enabled])));
    } catch (err) {
      setError(formatApiError(err, "Failed to load flags"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await saveEssAdminFeatureFlags(draft);
      setData(res);
      setDraft(Object.fromEntries(res.flags.map((f) => [f.key, f.enabled])));
      setMessage("Feature flags saved. Disabled features return 403 on mobile writes.");
    } catch (err) {
      setError(formatApiError(err, "Save failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Feature flags"
        description="Toggle mobile ESS capabilities. Backend enforces these on punch and leave writes."
        actions={
          <Button
            type="button"
            size="sm"
            className="cursor-pointer transition-colors duration-200"
            disabled={saving || loading}
            onClick={() => void save()}
          >
            {saving ? "Saving…" : "Save flags"}
          </Button>
        }
      />

      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
          {message}
        </p>
      ) : null}

      <div className="divide-y divide-border rounded-md border border-border bg-card">
        {loading && !data ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">Loading…</p>
        ) : (
          (data?.flags ?? []).map((flag) => (
            <label
              key={flag.key}
              className="flex cursor-pointer items-center justify-between gap-4 px-3 py-3 transition-colors duration-200 hover:bg-muted/40"
            >
              <div>
                <p className="text-sm font-medium text-foreground">{flag.label}</p>
                <p className="text-xs text-muted-foreground">{flag.key}</p>
              </div>
              <input
                type="checkbox"
                className="size-4 cursor-pointer accent-primary"
                checked={Boolean(draft[flag.key])}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, [flag.key]: e.target.checked }))
                }
              />
            </label>
          ))
        )}
      </div>
    </div>
  );
}
