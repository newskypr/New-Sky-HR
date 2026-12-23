import * as XLSX from 'xlsx';
import type { Employee } from '../types';

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface XLSXExportOptions {
  filename: string;
  sheetName: string;
  titleLines?: string[];
  headers: string[];
  rows: (string | number)[][];
  totalsRow?: (string | number)[];
  integerColumns?: number[];
  decimalColumns?: number[];
}

export function downloadXLSX({
  filename,
  sheetName,
  titleLines = [],
  headers,
  rows,
  totalsRow,
  integerColumns = [],
  decimalColumns = [],
}: XLSXExportOptions): void {
  const safeSheetName =
    sheetName.replace(/[\\/*?:[\]]/g, '').trim().slice(0, 31) || 'Sheet1';

  const aoa: (string | number)[][] = [];
  for (const line of titleLines) {
    aoa.push([line]);
  }
  if (titleLines.length > 0) {
    aoa.push([]);
  }

  const headerRowIndex = aoa.length;
  aoa.push(headers);
  for (const r of rows) {
    aoa.push(r);
  }
  const totalsRowIndex = totalsRow ? aoa.length : -1;
  if (totalsRow) {
    aoa.push(totalsRow);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Apply numeric display formats for Excel formulas/sorting compatibility
  const intSet = new Set(integerColumns);
  const decSet = new Set(decimalColumns);
  const firstDataRow = headerRowIndex + 1;
  const lastDataRow = totalsRow ? totalsRowIndex : aoa.length - 1;

  for (let r = firstDataRow; r <= lastDataRow; r++) {
    for (let c = 0; c < headers.length; c++) {
      const ref = XLSX.utils.encode_cell({ r, c });
      const cell = ws[ref];
      if (!cell || typeof cell.v !== 'number') continue;
      if (intSet.has(c)) cell.z = '#,##0';
      else if (decSet.has(c)) cell.z = '#,##0.##';
    }
  }

  // Merge title rows across all table columns
  if (titleLines.length > 0 && headers.length > 1) {
    ws['!merges'] = titleLines.map((_, idx) => ({
      s: { r: idx, c: 0 },
      e: { r: idx, c: headers.length - 1 },
    }));
  }

  // Compute readable column widths
  ws['!cols'] = headers.map((h, c) => {
    let maxLen = String(h).length;
    for (const r of rows) {
      const val = r[c];
      if (val !== undefined && val !== null) {
        const len = typeof val === 'number' ? val.toLocaleString('en-US').length : String(val).length;
        if (len > maxLen) maxLen = len;
      }
    }
    if (totalsRow && totalsRow[c] !== undefined && totalsRow[c] !== null) {
      const val = totalsRow[c];
      const len = typeof val === 'number' ? val.toLocaleString('en-US').length : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 10), 34) };
  });

  // Freeze header row for easy scrolling in Excel
  ws['!freeze'] = { xSplit: 1, ySplit: headerRowIndex + 1 };

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export type ParsedEmployeeInput = Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Parses a CSV or Excel (.xlsx / .xls) file into New Sky Employee rows.
 */
export async function parseStaffSpreadsheet(file: File): Promise<ParsedEmployeeInput[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

  const pick = (row: Record<string, unknown>, keys: string[]): string => {
    for (const k of Object.keys(row)) {
      const normalized = k.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      if (keys.includes(normalized)) {
        return String(row[k] ?? '').trim();
      }
    }
    return '';
  };

  return jsonRows
    .map((row) => {
      const name = pick(row, ['name', 'fullname', 'employeename', 'staffname']);
      const email = pick(row, ['email', 'gmail', 'googleemail']).toLowerCase();
      if (!name || !email) return null;
      const statusRaw = pick(row, ['status', 'employeestatus']).toLowerCase();
      const status: Employee['status'] = statusRaw.includes('new')
        ? 'New Staff'
        : statusRaw.includes('resign')
          ? 'Resigned'
          : statusRaw.includes('black')
            ? 'Blacklisted'
            : 'Active';
      const travelRaw = pick(row, ['travelallowanceeligible', 'traveleligible', 'travel']).toLowerCase();
      const travelAllowanceEligible =
        travelRaw === 'yes' || travelRaw === 'true' || travelRaw === '1' || travelRaw === 'y';
      const attRaw = pick(row, ['attendanceallowance', 'attendanceallowanceamount']);
      const attAmount = attRaw ? Number(attRaw.replace(/[^0-9.]/g, '')) || 35000 : 35000;
      const payRaw = pick(row, ['paymentmethod', 'payment', 'method']).toLowerCase();
      const paymentMethod: Employee['paymentMethod'] = payRaw.includes('cash') ? 'Cash' : 'Bank';
      const basicRaw = pick(row, ['basicsalary', 'salary', 'basic', 'mmk']);
      const joinDateRaw = pick(row, ['joindate', 'joined', 'startdate']) || '2025-01-01';
      const joinDate = /^\d{4}-\d{2}-\d{2}$/.test(joinDateRaw) ? joinDateRaw : '2025-01-01';

      return {
        name,
        email,
        position: pick(row, ['position', 'role', 'title', 'designation']) || 'Tour Executive',
        department: pick(row, ['department', 'dept', 'team']) || 'Operations',
        joinDate,
        status,
        basicSalary: Number(basicRaw.replace(/[^0-9.]/g, '')) || 400000,
        travelAllowanceEligible,
        attendanceAllowanceEnabled: attAmount > 0,
        attendanceAllowanceAmount: attAmount,
        otherAllowance: 0,
        adjustPlus: 0,
        paymentMethod,
        phone: pick(row, ['phone', 'msisdn', 'mobile', 'tel']),
        nrcIdNumber: pick(row, ['nrc', 'nrcidnumber', 'nrcid', 'idnumber']),
      } as ParsedEmployeeInput;
    })
    .filter((item): item is ParsedEmployeeInput => item !== null);
}
