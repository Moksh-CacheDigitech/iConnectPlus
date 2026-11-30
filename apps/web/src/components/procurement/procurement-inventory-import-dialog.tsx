"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Upload, X } from "lucide-react";

import { procurementUi } from "@/components/procurement/procurement-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ProcOrder } from "@/services/procurement-service";
import { parseInventoryImportExcel } from "@/utils/inventory-import-excel";

export const INVENTORY_WITHOUT_PO = "";

const PREVIEW_LIMIT = 80;

export type InventoryImportDraftRow = {
  id: string;
  product: string;
  serial: string;
  orderId: string;
  description?: string | null;
  vendor_name?: string | null;
  vendor_invoice_number?: string | null;
  vendor_invoice_date?: string | null;
  part_no?: string | null;
  unit_cost?: number | null;
  customer_name?: string | null;
  sales_spoc?: string | null;
  payment_terms?: string | null;
  payment_due_date?: string | null;
  received_on?: string | null;
};

type ProcurementInventoryImportDialogProps = {
  open: boolean;
  purchaseOrders: ProcOrder[];
  busy?: boolean;
  error?: string | null;
  progressLabel?: string | null;
  onClose: () => void;
  onConfirm: (rows: InventoryImportDraftRow[]) => void;
};

function poLabel(order: ProcOrder): string {
  return order.company_po_number?.trim() || order.document_number;
}

export function ProcurementInventoryImportDialog({
  open,
  purchaseOrders,
  busy,
  error,
  progressLabel,
  onClose,
  onConfirm,
}: ProcurementInventoryImportDialogProps) {
  const importRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);
  const [rows, setRows] = useState<InventoryImportDraftRow[]>([]);
  const [sheetLines, setSheetLines] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [bulkPoId, setBulkPoId] = useState(INVENTORY_WITHOUT_PO);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setRows([]);
      setSheetLines(0);
      setParseError(null);
      setParsing(false);
      setBulkPoId(INVENTORY_WITHOUT_PO);
    }
  }, [open]);

  const previewRows = useMemo(() => rows.slice(0, PREVIEW_LIMIT), [rows]);
  const hiddenCount = Math.max(0, rows.length - previewRows.length);

  if (!open || !mounted) return null;

  async function onFileSelected(file: File) {
    setParseError(null);
    setParsing(true);
    setRows([]);
    setSheetLines(0);
    try {
      const result = await parseInventoryImportExcel(file);
      if (!result.ok) {
        setParseError(result.message);
        return;
      }
      const stamp = Date.now();
      setSheetLines(result.sheetLines);
      setRows(
        result.rows.map((row, index) => ({
          id: `import-${index}-${stamp}`,
          product: row.product,
          serial: row.serial,
          orderId: INVENTORY_WITHOUT_PO,
          description: row.description ?? row.product,
          vendor_name: row.vendor_name ?? null,
          vendor_invoice_number: row.vendor_invoice_number ?? null,
          vendor_invoice_date: row.vendor_invoice_date ?? null,
          part_no: row.part_no ?? null,
          unit_cost: row.unit_cost ?? null,
          customer_name: row.customer_name ?? null,
          sales_spoc: row.sales_spoc ?? null,
          payment_terms: row.payment_terms ?? null,
          payment_due_date: row.payment_due_date ?? null,
          received_on: row.received_on ?? row.vendor_invoice_date ?? null,
        })),
      );
    } finally {
      setParsing(false);
    }
  }

  function applyBulkPo() {
    setRows((prev) => prev.map((r) => ({ ...r, orderId: bulkPoId })));
  }

  function onSave() {
    if (rows.length === 0) {
      setParseError("Import an Excel file with at least one product and serial.");
      return;
    }
    onConfirm(rows);
  }

  const displayError = parseError || error;
  const locked = Boolean(busy || parsing);

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-foreground/40 p-4"
      role="presentation"
      onClick={() => {
        if (!locked) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-import-title"
        className="flex max-h-[min(90vh,720px)] w-full max-w-3xl flex-col rounded-xl border border-border/80 bg-card shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div className="min-w-0">
            <h2 id="inventory-import-title" className="text-sm font-medium tracking-tight">
              Import inventory from Excel
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              ERP Inventory Excel (Item Description, Qty, Vendor, Invoice…) or Product + Serial.
              Qty expands into unit rows with auto serials when serial is missing.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 cursor-pointer"
            aria-label="Close"
            disabled={locked}
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 cursor-pointer transition-colors duration-200"
                disabled={locked}
                onClick={() => importRef.current?.click()}
              >
                {parsing ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 size-3.5" />
                )}
                {parsing ? "Parsing…" : "Choose Excel"}
              </Button>
              <input
                ref={importRef}
                type="file"
                accept=".xlsx,.xls,.xlsm,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void onFileSelected(file);
                }}
              />
              {rows.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs text-muted-foreground">Apply PO to all</label>
                  <select
                    className="h-8 max-w-[220px] cursor-pointer rounded-md border border-border bg-background px-2 text-xs"
                    value={bulkPoId}
                    disabled={locked}
                    onChange={(e) => setBulkPoId(e.target.value)}
                  >
                    <option value={INVENTORY_WITHOUT_PO}>Without PO</option>
                    {purchaseOrders.map((po) => (
                      <option key={po.id} value={po.id}>
                        {poLabel(po)}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 cursor-pointer text-xs transition-colors duration-200"
                    disabled={locked}
                    onClick={applyBulkPo}
                  >
                    Apply
                  </Button>
                </div>
              ) : null}
            </div>

            {rows.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Parsed {sheetLines.toLocaleString()} sheet line
                {sheetLines === 1 ? "" : "s"} → {rows.length.toLocaleString()} unit
                {rows.length === 1 ? "" : "s"}
                {hiddenCount > 0
                  ? ` (showing first ${PREVIEW_LIMIT.toLocaleString()}; all units will be saved)`
                  : ""}
                .
              </p>
            ) : null}

            {displayError ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {displayError}
              </div>
            ) : null}

            {progressLabel ? (
              <div className="rounded-md border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                {progressLabel}
              </div>
            ) : null}

            {parsing ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                Reading Excel…
              </p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Upload a sheet with Item Description + Qty (or Product + Serial) to assign PO links.
              </p>
            ) : (
              <div className={procurementUi.tableShell}>
                <div className={procurementUi.tableScroll}>
                  <table className={cn(procurementUi.table, "min-w-[640px]")}>
                    <thead className={procurementUi.thead}>
                      <tr>
                        <th className={procurementUi.th}>Product</th>
                        <th className={procurementUi.th}>Serial</th>
                        <th className={procurementUi.th}>Vendor</th>
                        <th className={procurementUi.th}>Unit price</th>
                        <th className={procurementUi.th}>Purchase order</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map((row) => (
                        <tr key={row.id} className={procurementUi.tr}>
                          <td className={procurementUi.td}>{row.product}</td>
                          <td className={cn(procurementUi.td, "font-mono text-xs")}>{row.serial}</td>
                          <td className={cn(procurementUi.td, "text-xs")}>
                            {row.vendor_name?.trim() || "—"}
                          </td>
                          <td className={cn(procurementUi.td, "text-xs tabular-nums")}>
                            {row.unit_cost != null && Number.isFinite(row.unit_cost)
                              ? row.unit_cost.toLocaleString("en-IN")
                              : "—"}
                          </td>
                          <td className={procurementUi.td}>
                            <select
                              className="h-8 w-full min-w-[160px] max-w-[240px] cursor-pointer rounded-md border border-border bg-background px-2 text-xs"
                              value={row.orderId}
                              disabled={locked}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id ? { ...r, orderId: e.target.value } : r,
                                  ),
                                )
                              }
                            >
                              <option value={INVENTORY_WITHOUT_PO}>Without PO</option>
                              {purchaseOrders.map((po) => (
                                <option key={po.id} value={po.id}>
                                  {poLabel(po)}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-border/60 px-5 py-4">
          <Button
            type="button"
            variant="outline"
            className="cursor-pointer transition-colors duration-200"
            disabled={locked}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="cursor-pointer transition-colors duration-200"
            disabled={locked || rows.length === 0}
            onClick={onSave}
          >
            {busy ? "Saving…" : "Save to inventory"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
