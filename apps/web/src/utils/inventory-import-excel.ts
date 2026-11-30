import { parseSpreadsheetFile, parseSpreadsheetMatrix } from "@/lib/spreadsheet";

export type InventoryExcelRow = {
  product: string;
  serial: string;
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

export type InventoryExcelParseResult =
  | { ok: true; rows: InventoryExcelRow[] }
  | { ok: false; message: string };

const FIELD_ALIASES: Record<string, keyof Omit<InventoryExcelRow, "serial"> | "quantity" | "serial"> = {
  product: "product",
  "product name": "product",
  "item description": "product",
  description: "description",
  serial: "serial",
  "serial number": "serial",
  "serial no": "serial",
  "serial no.": "serial",
  "vendor name": "vendor_name",
  vendor: "vendor_name",
  "invoice no": "vendor_invoice_number",
  "invoice no.": "vendor_invoice_number",
  "invoice number": "vendor_invoice_number",
  "invoice date": "vendor_invoice_date",
  "part no": "part_no",
  "part no.": "part_no",
  part: "part_no",
  qty: "quantity",
  quantity: "quantity",
  "unit price": "unit_cost",
  "unit cost": "unit_cost",
  "customer name": "customer_name",
  customer: "customer_name",
  "sales spoc": "sales_spoc",
  spoc: "sales_spoc",
  "payment terms": "payment_terms",
  payterms: "payment_terms",
  "payment due date": "payment_due_date",
  "due date": "payment_due_date",
};

function normKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function cleanText(value: unknown): string | null {
  const text = String(value ?? "").trim();
  if (!text || ["na", "n/a", "-", "null"].includes(text.toLowerCase())) return null;
  return text;
}

function toIsoDate(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  if (!text) return null;
  // Excel serial date (days since 1899-12-30) when parsed as number.
  if (/^\d+(\.\d+)?$/.test(text)) {
    const n = Number(text);
    if (n > 20000 && n < 80000) {
      const epoch = Date.UTC(1899, 11, 30) + Math.round(n) * 86400000;
      return new Date(epoch).toISOString().slice(0, 10);
    }
  }
  const d = new Date(text);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  return null;
}

function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function toQty(value: unknown): number {
  const n = toNumber(value);
  if (n == null || n <= 0) return 1;
  return Math.max(1, Math.round(n));
}

function paymentTerms(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") return String(Math.trunc(value));
  return cleanText(value);
}

function rowLooksLikeProductSerialHeader(row: unknown[]): boolean {
  const text = row.map((c) => String(c ?? "").toLowerCase()).join(" ");
  return text.includes("product") && text.includes("serial");
}

function rowLooksLikeErpInventoryHeader(row: unknown[]): boolean {
  const text = row.map((c) => normKey(String(c ?? ""))).join("|");
  return (
    (text.includes("item description") || text.includes("product")) &&
    (text.includes("vendor") || text.includes("invoice") || text.includes("qty"))
  );
}

function expandUnits(base: Omit<InventoryExcelRow, "serial"> & { serial?: string | null }, qty: number, lineNo: number): InventoryExcelRow[] {
  const rows: InventoryExcelRow[] = [];
  const inv = (base.vendor_invoice_number || "NOINV").replace(/[^\w.-]+/g, "").slice(0, 24) || "NOINV";
  for (let unitIndex = 1; unitIndex <= qty; unitIndex += 1) {
    let serial = (base.serial || "").trim();
    if (!serial) {
      serial = `LEGACY-${String(lineNo).padStart(3, "0")}-${inv}-${String(unitIndex).padStart(5, "0")}`;
    } else if (qty > 1) {
      serial = `${serial}-${unitIndex}`;
    }
    rows.push({
      product: base.product,
      serial,
      description: base.description ?? base.product,
      vendor_name: base.vendor_name ?? null,
      vendor_invoice_number: base.vendor_invoice_number ?? null,
      vendor_invoice_date: base.vendor_invoice_date ?? null,
      part_no: base.part_no ?? null,
      unit_cost: base.unit_cost ?? null,
      customer_name: base.customer_name ?? null,
      sales_spoc: base.sales_spoc ?? null,
      payment_terms: base.payment_terms ?? null,
      payment_due_date: base.payment_due_date ?? null,
      received_on: base.received_on ?? base.vendor_invoice_date ?? null,
    });
  }
  return rows;
}

function parseMatrix(matrix: unknown[][]): InventoryExcelRow[] {
  if (matrix.length === 0) return [];
  const header = matrix[0] ?? [];
  if (rowLooksLikeErpInventoryHeader(header)) {
    const colMap = new Map<number, string>();
    header.forEach((cell, idx) => {
      const alias = FIELD_ALIASES[normKey(String(cell ?? ""))];
      if (alias) colMap.set(idx, alias);
    });
    const rows: InventoryExcelRow[] = [];
    let lineNo = 0;
    for (let r = 1; r < matrix.length; r += 1) {
      const row = matrix[r] ?? [];
      const mapped: Record<string, unknown> = {};
      for (const [idx, field] of colMap.entries()) {
        mapped[field] = row[idx];
      }
      const product = cleanText(mapped.product);
      if (!product) continue;
      lineNo += 1;
      const qty = toQty(mapped.quantity);
      const invoiceDate = toIsoDate(mapped.vendor_invoice_date);
      rows.push(
        ...expandUnits(
          {
            product,
            serial: cleanText(mapped.serial),
            description: product,
            vendor_name: cleanText(mapped.vendor_name),
            vendor_invoice_number: cleanText(mapped.vendor_invoice_number),
            vendor_invoice_date: invoiceDate,
            part_no: cleanText(mapped.part_no),
            unit_cost: toNumber(mapped.unit_cost),
            customer_name: cleanText(mapped.customer_name),
            sales_spoc: cleanText(mapped.sales_spoc),
            payment_terms: paymentTerms(mapped.payment_terms),
            payment_due_date: toIsoDate(mapped.payment_due_date),
            received_on: invoiceDate,
          },
          qty,
          lineNo,
        ),
      );
    }
    return rows;
  }

  const rows: InventoryExcelRow[] = [];
  let start = 0;
  if (rowLooksLikeProductSerialHeader(header)) start = 1;
  for (let r = start; r < matrix.length; r += 1) {
    const row = matrix[r] ?? [];
    const product = String(row[0] ?? "").trim();
    const serial = String(row[1] ?? "").trim();
    if (!product && !serial) continue;
    if (!product || !serial) continue;
    rows.push({ product, serial, description: product });
  }
  return rows;
}

function parseKeyed(json: Record<string, unknown>[]): InventoryExcelRow[] {
  const rows: InventoryExcelRow[] = [];
  let lineNo = 0;
  for (const row of json) {
    const mapped: Record<string, unknown> = {};
    for (const [rawKey, value] of Object.entries(row)) {
      const alias = FIELD_ALIASES[normKey(rawKey)];
      if (alias) mapped[alias] = value;
    }
    const product = cleanText(mapped.product);
    if (!product) continue;
    lineNo += 1;
    const hasCommercial =
      mapped.vendor_name != null ||
      mapped.vendor_invoice_number != null ||
      mapped.quantity != null ||
      mapped.unit_cost != null;
    if (hasCommercial || !cleanText(mapped.serial)) {
      const qty = toQty(mapped.quantity);
      const invoiceDate = toIsoDate(mapped.vendor_invoice_date);
      rows.push(
        ...expandUnits(
          {
            product,
            serial: cleanText(mapped.serial),
            description: product,
            vendor_name: cleanText(mapped.vendor_name),
            vendor_invoice_number: cleanText(mapped.vendor_invoice_number),
            vendor_invoice_date: invoiceDate,
            part_no: cleanText(mapped.part_no),
            unit_cost: toNumber(mapped.unit_cost),
            customer_name: cleanText(mapped.customer_name),
            sales_spoc: cleanText(mapped.sales_spoc),
            payment_terms: paymentTerms(mapped.payment_terms),
            payment_due_date: toIsoDate(mapped.payment_due_date),
            received_on: invoiceDate,
          },
          qty,
          lineNo,
        ),
      );
      continue;
    }
    const serial = cleanText(mapped.serial);
    if (!serial) continue;
    rows.push({ product, serial, description: product });
  }
  return rows;
}

/** Supports legacy ERP Inventory columns, or Product + Serial (A/B). */
export async function parseInventoryImportExcel(file: File): Promise<InventoryExcelParseResult> {
  try {
    const json = await parseSpreadsheetFile(file);
    let rows = parseKeyed(json);
    if (rows.length === 0) {
      const matrix = await parseSpreadsheetMatrix(file);
      rows = parseMatrix(matrix);
    }
    if (rows.length === 0) {
      return {
        ok: false,
        message:
          "No rows found. Use the ERP Inventory template (Item Description, Qty, …) or Product + Serial.",
      };
    }
    return { ok: true, rows };
  } catch {
    return { ok: false, message: "Could not parse the Excel file." };
  }
}
