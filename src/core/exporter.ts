/**
 * CSV exports. Everything is built in the browser and handed to the user as a download;
 * nothing is sent anywhere. Cells are protected against spreadsheet formula injection.
 */
import { csvToRecords, mapRecords, newUid, parseImportance } from './importer';
import type { Importance, PersonInput } from './types';

/** Quote a CSV cell. Cells that a spreadsheet would run as a formula get a leading apostrophe. */
export function csvCell(v: unknown, sep: string): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s.includes(sep) || /["\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/** Semicolon for German (Excel default in Germany), comma for English. UTF-8 with BOM so Excel shows umlauts. */
export function toCsv(rows: unknown[][], lang: 'de' | 'en'): string {
  const sep = lang === 'de' ? ';' : ',';
  return '﻿' + rows.map(r => r.map(c => csvCell(c, sep)).join(sep)).join('\r\n') + '\r\n';
}

const IMP: Record<'de' | 'en', Record<Importance, string>> = {
  de: { High: 'Hoch', Medium: 'Mittel', Low: 'Niedrig' },
  en: { High: 'High', Medium: 'Medium', Low: 'Low' },
};

/** The team list in the upload format, so it can be loaded again later. */
export function teamCsv(rows: PersonInput[], lang: 'de' | 'en', currentYear: number): string {
  const head = lang === 'de'
    ? ['Beruf', 'Geburtsjahr', 'Geburtsmonat', 'Abteilung', 'Wichtigkeit', 'Berufserfahrung (Jahre)', 'Zertifikate']
    : ['Job Role', 'Birth Year', 'Birth Month', 'Department', 'Importance', 'Years of Experience', 'Certificates'];
  const body = rows
    .filter(r => r.role.trim() || r.birthYear !== null || r.age !== null)
    .map(r => [
      r.role.trim(),
      r.birthYear ?? (r.age !== null ? currentYear - r.age : ''),
      r.birthMonth ?? '',
      r.dept.trim(),
      IMP[lang][r.importance],
      r.exp ?? '',
      (r.certs ?? '').trim(),
    ]);
  return toCsv([head, ...body], lang);
}

/* ---------------- paste from a spreadsheet ---------------- */

const isYear = (v: number, now: number) => Number.isInteger(v) && v >= 1920 && v <= now;
const isAge = (v: number) => Number.isInteger(v) && v >= 14 && v <= 90;

/**
 * Rows copied from Excel / Google Sheets (tab-separated). With a header row the normal column
 * detection is used. Without one, columns are recognised by content: a 4-digit year, a month
 * 1–12, an importance word, the first text column is the role and the second the department.
 * Returns null when the text is a single plain value (normal paste).
 */
export function parsePasted(text: string, currentYear: number): PersonInput[] | null {
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  const lines = clean.split('\n').filter(l => l.trim() !== '');
  if (!lines.length || (lines.length === 1 && !lines[0].includes('\t'))) return null;

  // With header row: reuse the file importer.
  const asCsv = lines.map(l => l.split('\t').map(c => '"' + c.replace(/"/g, '""') + '"').join(';')).join('\n');
  const mapped = mapRecords(csvToRecords(asCsv));
  if (mapped.rows.length) return mapped.rows;
  if (mapped.warns[0]?.[0] !== 'fMissing') return [];

  const out: PersonInput[] = [];
  for (const line of lines) {
    const cells = line.split('\t').map(c => c.trim());
    let role = '', dept = '', year: number | null = null, month: number | null = null, age: number | null = null;
    let importance: Importance | null = null;
    for (const c of cells) {
      if (!c) continue;
      const n = Number(c.replace(',', '.'));
      const imp = parseImportance(c);
      if (!isNaN(n)) {
        if (year === null && isYear(n, currentYear)) year = n;
        else if (month === null && Number.isInteger(n) && n >= 1 && n <= 12) month = n;
        else if (age === null && year === null && isAge(n)) age = n;
      } else if (imp && importance === null) importance = imp;
      else if (!role) role = c.slice(0, 120);
      else if (!dept) dept = c.slice(0, 120);
    }
    if (!role && year === null && age === null) continue;
    out.push({ uid: newUid(), id: '', role, dept, birthYear: year, birthMonth: year !== null ? month : null, age: year === null ? age : null, importance: importance ?? 'Medium' });
  }
  return out;
}
