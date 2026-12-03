"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatApiError } from "@/services/api-client";
import {
  loadEssAdminFaceSettings,
  saveEssAdminFaceSettings,
  type EssAdminFaceSettings,
  type EssFaceSettingsField,
} from "@/services/employee-app-admin-service";

type Draft = Record<string, boolean | number>;

function toDraft(effective: Record<string, boolean | number>): Draft {
  return { ...effective };
}

export function EmployeeAppFaceSettingsPage() {
  const [data, setData] = useState<EssAdminFaceSettings | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadEssAdminFaceSettings();
      setData(res);
      setDraft(toDraft(res.effective));
    } catch (err) {
      setError(formatApiError(err, "Failed to load face settings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const fields = useMemo(() => data?.fields ?? [], [data?.fields]);

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await saveEssAdminFaceSettings(draft);
      setData(res);
      setDraft(toDraft(res.effective));
      setMessage(
        "Face settings saved. Mobile enroll/punch picks them up on the next request.",
      );
    } catch (err) {
      setError(formatApiError(err, "Save failed"));
    } finally {
      setSaving(false);
    }
  }

  function resetToDefaults() {
    if (!data?.defaults) return;
    setDraft(toDraft(data.defaults));
    setMessage("Draft reset to environment defaults — click Save to apply.");
  }

  function renderField(field: EssFaceSettingsField) {
    const value = draft[field.key];
    if (field.type === "bool") {
      return (
        <label
          key={field.key}
          className="flex cursor-pointer items-start justify-between gap-4 px-3 py-3 transition-colors duration-200 hover:bg-muted/40"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">{field.label}</p>
            <p className="text-xs text-muted-foreground">{field.help}</p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {field.key}
            </p>
          </div>
          <input
            type="checkbox"
            className="mt-1 size-4 cursor-pointer accent-primary"
            checked={Boolean(value)}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, [field.key]: e.target.checked }))
            }
          />
        </label>
      );
    }

    return (
      <div
        key={field.key}
        className="grid gap-2 px-3 py-3 transition-colors duration-200 hover:bg-muted/40 sm:grid-cols-[1fr_160px] sm:items-center"
      >
        <div className="min-w-0">
          <Label htmlFor={`face-${field.key}`} className="text-sm font-medium">
            {field.label}
          </Label>
          <p className="text-xs text-muted-foreground">{field.help}</p>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
            {field.key}
          </p>
        </div>
        <Input
          id={`face-${field.key}`}
          type="number"
          className="h-9 cursor-pointer tabular-nums transition-colors duration-200"
          min={field.min}
          max={field.max}
          step={field.step ?? (field.type === "float" ? 0.01 : 1)}
          value={value === undefined || value === null ? "" : String(value)}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") return;
            const num =
              field.type === "float" ? Number.parseFloat(raw) : Number.parseInt(raw, 10);
            if (Number.isNaN(num)) return;
            setDraft((prev) => ({ ...prev, [field.key]: num }));
          }}
        />
      </div>
    );
  }

  const nearMisses = data?.near_misses ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Face capture settings"
        description="Tune attendance face match, liveness, and replay controls without a code deploy. Values override environment defaults for this tenant."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="cursor-pointer transition-colors duration-200"
              disabled={saving || loading || !data}
              onClick={() => resetToDefaults()}
            >
              Reset draft
            </Button>
            <Button
              type="button"
              size="sm"
              className="cursor-pointer transition-colors duration-200"
              disabled={saving || loading}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : "Save settings"}
            </Button>
          </div>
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

      <div className="rounded-md border border-border bg-card">
        <div className="border-b border-border px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Security & accuracy
          </p>
          {data?.updated_at ? (
            <p className="text-xs text-muted-foreground">
              Last saved {new Date(data.updated_at).toLocaleString()}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Using environment defaults until you save tenant overrides.
            </p>
          )}
        </div>
        <div className="divide-y divide-border">
          {loading && !data ? (
            <p className="px-3 py-6 text-sm text-muted-foreground">Loading…</p>
          ) : (
            fields.map((field) => renderField(field))
          )}
        </div>
      </div>

      <div className="rounded-md border border-border bg-card">
        <div className="border-b border-border px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Near-miss log (tuning)
          </p>
          <p className="text-xs text-muted-foreground">
            Scores at or above near-miss floor but below match threshold — use these to
            calibrate threshold without guessing.
          </p>
        </div>
        {nearMisses.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">No near-misses recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">When</th>
                  <th className="px-3 py-2 font-medium">Employee</th>
                  <th className="px-3 py-2 font-medium">Score</th>
                  <th className="px-3 py-2 font-medium">Threshold</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {nearMisses.map((row, idx) => (
                  <tr key={`${row.at}-${row.employee_id}-${idx}`} className="tabular-nums">
                    <td className="px-3 py-2 text-muted-foreground">
                      {row.at ? new Date(row.at).toLocaleString() : "—"}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      {row.employee_id?.slice(0, 8) ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      {typeof row.score === "number" ? row.score.toFixed(3) : "—"}
                    </td>
                    <td className="px-3 py-2">
                      {typeof row.threshold === "number" ? row.threshold.toFixed(3) : "—"}
                    </td>
                    <td className="px-3 py-2">{row.action ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
