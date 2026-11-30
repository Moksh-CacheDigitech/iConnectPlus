"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatApiError } from "@/services/api-client";
import {
  approveEssAdminLeave,
  loadEssAdminAttendance,
  loadEssAdminLeaveRequests,
  rejectEssAdminLeave,
  type EssAdminAttendanceRow,
  type EssAdminLeaveRow,
} from "@/services/employee-app-admin-service";

type Tab = "attendance" | "leave";

export function EmployeeAppAttendancePage() {
  const [tab, setTab] = useState<Tab>("leave");
  const [attendance, setAttendance] = useState<EssAdminAttendanceRow[]>([]);
  const [leaves, setLeaves] = useState<EssAdminLeaveRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === "attendance") {
        const res = await loadEssAdminAttendance({ page: 1, page_size: 50 });
        setAttendance(res.items);
      } else {
        const res = await loadEssAdminLeaveRequests({
          kind: "leave",
          page: 1,
          page_size: 50,
        });
        setLeaves(res.items);
      }
    } catch (err) {
      setError(formatApiError(err, "Failed to load"));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(id: string, action: "approve" | "reject") {
    setActingId(id);
    try {
      if (action === "approve") await approveEssAdminLeave(id);
      else await rejectEssAdminLeave(id);
      await load();
    } catch (err) {
      setError(formatApiError(err, "Action failed"));
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Attendance & Leave"
        description="Review mobile punches and approve or reject leave requests."
      />

      <div className="flex gap-2">
        {(
          [
            ["leave", "Leave requests"],
            ["attendance", "Punches"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            type="button"
            size="sm"
            variant={tab === id ? "default" : "outline"}
            className="cursor-pointer transition-colors duration-200"
            onClick={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            {tab === "attendance" ? (
              <tr>
                <th className="px-3 py-2 font-medium">Employee</th>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">In</th>
                <th className="px-3 py-2 font-medium">Out</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Source</th>
              </tr>
            ) : (
              <tr>
                <th className="px-3 py-2 font-medium">Employee</th>
                <th className="px-3 py-2 font-medium">Dates</th>
                <th className="px-3 py-2 font-medium">Doc</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Actions</th>
              </tr>
            )}
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-muted-foreground">
                  Loading…
                </td>
              </tr>
            ) : tab === "attendance" ? (
              attendance.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-muted-foreground">
                    No attendance rows.
                  </td>
                </tr>
              ) : (
                attendance.map((row) => (
                  <tr key={row.id} className="border-t border-border">
                    <td className="px-3 py-2">
                      <div className="font-medium">{row.employee_name}</div>
                      <div className="text-xs text-muted-foreground">{row.employee_code}</div>
                    </td>
                    <td className="px-3 py-2 tabular-nums">{row.attendance_date}</td>
                    <td className="px-3 py-2 tabular-nums text-xs">
                      {row.check_in_at?.slice(11, 19) ?? "—"}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-xs">
                      {row.check_out_at?.slice(11, 19) ?? "—"}
                    </td>
                    <td className="px-3 py-2">{row.attendance_status}</td>
                    <td className="px-3 py-2">{row.source}</td>
                  </tr>
                ))
              )
            ) : leaves.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-muted-foreground">
                  No open leave requests.
                </td>
              </tr>
            ) : (
              leaves.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    <div className="font-medium">{row.employee_name}</div>
                    <div className="text-xs text-muted-foreground">{row.employee_code}</div>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-xs">
                    {row.start_date ?? "—"} → {row.end_date ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-xs">{row.document_number ?? "—"}</td>
                  <td className="px-3 py-2">{row.status}</td>
                  <td className="px-3 py-2">
                    {["submitted", "manager_approved"].includes(row.status) ? (
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          className="cursor-pointer transition-colors duration-200"
                          disabled={actingId === row.id}
                          onClick={() => void act(row.id, "approve")}
                        >
                          Approve
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="cursor-pointer transition-colors duration-200"
                          disabled={actingId === row.id}
                          onClick={() => void act(row.id, "reject")}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
