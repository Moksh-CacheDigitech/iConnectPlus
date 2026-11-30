import { readSheet } from "read-excel-file/browser";

import { parseSpreadsheetFileAsMatrix } from "@/lib/spreadsheet";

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
  | { ok: true; rows: InventoryExcelRow[]; sheetLines: number }
  | { ok: false; message: string };

/** Cap so a runaway sheet cannot freeze the browser (real ERP stock can be 20k+ units). */
export const INVENTORY_IMPORT_MAX_UNITS = 100_000;

type MappedField =
  | keyof Omit<InventoryExcelRow, "serial">
  | "quantity"
  | "serial"
  | "ignore";

/**
 * Header aliases aligned with apps/api/scripts/import_legacy_erp_inventory.py
 * plus common ERP export labels. Do NOT map S.No / Sr No → serial (those are row indexes).
 */
const FIELD_ALIASES: Record<string, MappedField> = {
  product: "product",
  "product name": "product",
  "item description": "product",
  "item desc": "product",
  "item name": "product",
  particulars: "product",
  particular: "product",
  material: "product",
  "material description": "product",
  "material name": "product",
  "item details": "product",
  description: "description",
  serial: "serial",
  "serial number": "serial",
  "serial no": "serial",
  "serial no.": "serial",
  "serial#": "serial",
  "vendor name": "vendor_name",
  vendor: "vendor_name",
  supplier: "vendor_name",
  "supplier name": "vendor_name",
  "party name": "vendor_name",
  "invoice no": "vendor_invoice_number",
  "invoice no.": "vendor_invoice_number",
  "invoice number": "vendor_invoice_number",
  "inv no": "vendor_invoice_number",
  "inv no.": "vendor_invoice_number",
  "inv number": "vendor_invoice_number",
  "bill no": "vendor_invoice_number",
  "bill no.": "vendor_invoice_number",
  "bill number": "vendor_invoice_number",
  "invoice date": "vendor_invoice_date",
  "inv date": "vendor_invoice_date",
  "bill date": "vendor_invoice_date",
  "part no": "part_no",
  "part no.": "part_no",
  part: "part_no",
  "part number": "part_no",
  "part code": "part_no",
  sku: "part_no",
  qty: "quantity",
  quantity: "quantity",
  qnty: "quantity",
  "stock qty": "quantity",
  "unit price": "unit_cost",
  "unit cost": "unit_cost",
  rate: "unit_cost",
  "basic rate": "unit_cost",
  "unit rate": "unit_cost",
  price: "unit_cost",
  "purchase rate": "unit_cost",
  "customer name": "customer_name",
  customer: "customer_name",
  "end customer": "customer_name",
  "sales spoc": "sales_spoc",
  spoc: "sales_spoc",
  "sales person": "sales_spoc",
  "payment terms": "payment_terms",
  payterms: "payment_terms",
  "pay terms": "payment_terms",
  "credit days": "payment_terms",
  "payment due date": "payment_due_date",
  "due date": "payment_due_date",
  // Row index / totals — never treat as serial or qty.
  "s no": "ignore",
  "s. no": "ignore",
  "s.no": "ignore",
  sno: "ignore",
  "sr no": "ignore",
  "sr. no": "ignore",
  "sr.no": "ignore",
  "sl no": "ignore",
  "sl. no": "ignore",
  "sl.no": "ignore",
  "row no": "ignore",
  "#": "ignore",
  amount: "ignore",
  total: "ignore",
  "line total": "ignore",
  "line amount": "ignore",
  "taxable amount": "ignore",
  "tax amount": "ignore",
  gst: "ignore",
  cgst: "ignore",
  sgst: "ignore",
  igst: "ignore",
  hsn: "ignore",
  "hsn code": "ignore",
  "hsn/sac": "ignore",
  uom: "ignore",
  unit: "ignore",
  units: "ignore",
};

function normKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[#]+/g, "#")
    .replace(/[._]+/g, " ")
    .replace(/\s+/g, " ");
}

function resolveAlias(rawHeader: unknown): MappedField | null {
  const key = normKey(String(rawHeader ?? ""));
  if (!key) return null;
  if (FIELD_ALIASES[key]) return FIELD_ALIASES[key];
  // Soft match: header starts with a known alias (e.g. "Qty (Nos)").
  for (const [alias, field] of Object.entries(FIELD_ALIASES)) {
    if (key === alias || key.startsWith(`${alias} `) || key.startsWith(`${alias}(`)) {
      return field;
    }
  }
  return null;
}

function cleanText(value: unknown): string | null {
  const text = String(value ?? "").trim();
  if (!text || ["na", "n/a", "-", "null", "#n/a", "#ref!", "#value!"].includes(text.toLowerCase())) {
    return null;
  }
  return text;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Local calendar date — avoid UTC shift from toISOString(). */
function localIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toIsoDate(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return localIsoDate(value);
  }
  const text = String(value).trim();
  if (!text) return null;

  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);

  // Excel serial date (days since 1899-12-30).
  if (/^\d+(\.\d+)?$/.test(text)) {
    const n = Number(text);
    if (n > 20000 && n < 80000) {
      const epoch = Date.UTC(1899, 11, 30) + Math.round(n) * 86400000;
      const d = new Date(epoch);
      return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    }
  }

  // India / ERP sheets: DD/MM/YYYY or DD-MM-YYYY (also D/M/YY).
  const dmy = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return localIsoDate(parsed);
  return null;
}

function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = String(value)
    .replace(/,/g, "")
    .replace(/₹/g, "")
    .replace(/rs\.?/gi, "")
    .trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Exact Qty from the sheet — never invent or clamp (except empty → 1 unit). */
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

function buildColMap(header: unknown[]): Map<number, MappedField> {
  const colMap = new Map<number, MappedField>();
  header.forEach((cell, idx) => {
    const alias = resolveAlias(cell);
    if (alias) colMap.set(idx, alias);
  });
  return colMap;
}

function colMapFields(colMap: Map<number, MappedField>): Set<MappedField> {
  return new Set(colMap.values());
}

function isCommercialColMap(colMap: Map<number, MappedField>): boolean {
  const fields = colMapFields(colMap);
  return (
    fields.has("product") &&
    (fields.has("quantity") ||
      fields.has("vendor_name") ||
      fields.has("vendor_invoice_number") ||
      fields.has("unit_cost") ||
      fields.has("vendor_invoice_date"))
  );
}

function aliasHits(row: unknown[]): number {
  let hits = 0;
  for (const cell of row) {
    const alias = resolveAlias(cell);
    if (alias && alias !== "ignore") hits += 1;
  }
  return hits;
}

function rowLooksLikeProductSerialHeader(row: unknown[]): boolean {
  const mapped = buildColMap(row);
  const fields = colMapFields(mapped);
  return fields.has("product") && fields.has("serial") && !isCommercialColMap(mapped);
}

function findHeaderRowIndex(matrix: unknown[][]): number {
  const limit = Math.min(matrix.length, 50);
  let bestIdx = 0;
  let bestHits = -1;
  for (let i = 0; i < limit; i += 1) {
    const row = matrix[i] ?? [];
    const colMap = buildColMap(row);
    if (isCommercialColMap(colMap) || rowLooksLikeProductSerialHeader(row)) {
      return i;
    }
    const hits = aliasHits(row);
    if (hits > bestHits) {
      bestHits = hits;
      bestIdx = i;
    }
  }
  return bestHits >= 2 ? bestIdx : 0;
}

function expandUnits(
  base: Omit<InventoryExcelRow, "serial"> & { serial?: string | null },
  qty: number,
  lineNo: number,
): InventoryExcelRow[] {
  const rows: InventoryExcelRow[] = [];
  const inv =
    (base.vendor_invoice_number || "NOINV").replace(/[^\w.-]+/g, "").slice(0, 24) || "NOINV";
  for (let unitIndex = 1; unitIndex <= qty; unitIndex += 1) {
    let serial = (base.serial || "").trim();
    if (!serial) {
      serial = `LEGACY-${String(lineNo).padStart(4, "0")}-${inv}-${String(unitIndex).padStart(5, "0")}`;
    } else if (qty > 1) {
      serial = `${serial}-${unitIndex}`;
    }
    rows.push({
      product: base.product,
      serial: serial.slice(0, 120),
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

function parseErpMatrix(
  matrix: unknown[][],
  headerIndex: number,
): { rows: InventoryExcelRow[]; sheetLines: number } {
  const header = matrix[headerIndex] ?? [];
  const colMap = buildColMap(header);
  if (!colMapFields(colMap).has("product")) {
    return { rows: [], sheetLines: 0 };
  }

  const rows: InventoryExcelRow[] = [];
  let lineNo = 0;
  for (let r = headerIndex + 1; r < matrix.length; r += 1) {
    const row = matrix[r] ?? [];
    if (!row.some((cell) => cell != null && String(cell).trim() !== "")) continue;

    const mapped: Partial<Record<MappedField, unknown>> = {};
    for (const [idx, field] of colMap.entries()) {
      if (field === "ignore") continue;
      // First non-empty wins when duplicate headers map to the same field.
      if (mapped[field] == null || mapped[field] === "") {
        mapped[field] = row[idx];
      }
    }
    const product = cleanText(mapped.product);
    if (!product) continue;
    lineNo += 1;
    const qty = toQty(mapped.quantity);
    const invoiceDate = toIsoDate(mapped.vendor_invoice_date);
    const unitCost = toNumber(mapped.unit_cost);
    rows.push(
      ...expandUnits(
        {
          product,
          serial: cleanText(mapped.serial),
          description: cleanText(mapped.description) ?? product,
          vendor_name: cleanText(mapped.vendor_name),
          vendor_invoice_number: cleanText(mapped.vendor_invoice_number),
          vendor_invoice_date: invoiceDate,
          part_no: cleanText(mapped.part_no),
          unit_cost: unitCost,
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
  return { rows, sheetLines: lineNo };
}

function parseProductSerialMatrix(
  matrix: unknown[][],
  headerIndex: number,
): { rows: InventoryExcelRow[]; sheetLines: number } {
  const header = matrix[headerIndex] ?? [];
  const colMap = buildColMap(header);
  const fields = colMapFields(colMap);

  // Prefer explicit Product + Serial columns when present.
  if (fields.has("product") && fields.has("serial")) {
    const rows: InventoryExcelRow[] = [];
    for (let r = headerIndex + 1; r < matrix.length; r += 1) {
      const row = matrix[r] ?? [];
      const mapped: Partial<Record<MappedField, unknown>> = {};
      for (const [idx, field] of colMap.entries()) {
        if (field === "ignore") continue;
        mapped[field] = row[idx];
      }
      const product = cleanText(mapped.product);
      const serial = cleanText(mapped.serial);
      if (!product || !serial) continue;
      rows.push({
        product,
        serial: serial.slice(0, 120),
        description: cleanText(mapped.description) ?? product,
      });
    }
    return { rows, sheetLines: rows.length };
  }

  // Legacy A/B fallback only when the sheet truly looks like Product|Serial.
  let start = headerIndex;
  if (rowLooksLikeProductSerialHeader(header)) start = headerIndex + 1;
  const rows: InventoryExcelRow[] = [];
  for (let r = start; r < matrix.length; r += 1) {
    const row = matrix[r] ?? [];
    const product = String(row[0] ?? "").trim();
    const serial = String(row[1] ?? "").trim();
    if (!product && !serial) continue;
    if (!product || !serial) continue;
    // Guard: vendor-like second column means this is not Product|Serial.
    if (/pvt\.?\s*ltd|limited|llp|inc\.?|corp/i.test(serial) && serial.length > 20) {
      continue;
    }
    rows.push({ product, serial: serial.slice(0, 120), description: product });
  }
  return { rows, sheetLines: rows.length };
}

async function readMatrixOnce(file: File): Promise<unknown[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || file.type === "text/csv") {
    return parseSpreadsheetFileAsMatrix(file);
  }
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm") || name.endsWith(".xls")) {
    // Keep typed cells (Date/number) — single pass, no second read.
    return readSheet(file);
  }
  throw new Error("Unsupported file type. Please upload a .csv or .xlsx file.");
}

/** Supports legacy ERP Inventory columns, or Product + Serial. */
export async function parseInventoryImportExcel(file: File): Promise<InventoryExcelParseResult> {
  try {
    const matrix = await readMatrixOnce(file);
    if (matrix.length === 0) {
      return { ok: false, message: "Excel is empty." };
    }

    const headerIndex = findHeaderRowIndex(matrix);
    const header = matrix[headerIndex] ?? [];
    const colMap = buildColMap(header);

    let parsed: { rows: InventoryExcelRow[]; sheetLines: number };
    if (isCommercialColMap(colMap) || colMapFields(colMap).has("product")) {
      parsed = parseErpMatrix(matrix, headerIndex);
    } else {
      parsed = parseProductSerialMatrix(matrix, headerIndex);
    }

    // If commercial headers exist but ERP parse got nothing, scan again for a better header.
    if (parsed.rows.length === 0) {
      for (let i = 0; i < Math.min(matrix.length, 50); i += 1) {
        const candidate = buildColMap(matrix[i] ?? []);
        if (isCommercialColMap(candidate)) {
          parsed = parseErpMatrix(matrix, i);
          if (parsed.rows.length > 0) break;
        }
      }
    }

    if (parsed.rows.length === 0) {
      parsed = parseProductSerialMatrix(matrix, headerIndex);
    }

    if (parsed.rows.length === 0) {
      return {
        ok: false,
        message:
          "No rows found. Use the ERP Inventory template (Item Description, Qty, Vendor, Invoice, Unit Price…) or Product + Serial.",
      };
    }
    if (parsed.rows.length > INVENTORY_IMPORT_MAX_UNITS) {
      return {
        ok: false,
        message: `This sheet expands to ${parsed.rows.length.toLocaleString()} units (max ${INVENTORY_IMPORT_MAX_UNITS.toLocaleString()}). Split the file or check Qty values.`,
      };
    }
    return { ok: true, rows: parsed.rows, sheetLines: parsed.sheetLines };
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` ${err.message}` : "";
    return { ok: false, message: `Could not parse the Excel file.${detail}` };
  }
}
