/**
 * Optional "keep the list in this browser". Off by default. When on, the list and settings are
 * kept in localStorage on this device only; they are never sent anywhere. Turning it off deletes them.
 */
import type { ImportWarning } from '../core/importer';
import { newUid } from '../core/importer';
import { cleanExp } from '../core/calc';
import { clamp, defaultSettings, MAX_PEOPLE, scenarioLimits, SETTING_LIMITS } from '../core/settings';
import type { Importance, PersonInput, Settings } from '../core/types';

const KEY_ON = 'sr_remember';
const KEY_DATA = 'sr_team';
const VERSION = 1;

interface Saved {
  v: number;
  rows: PersonInput[];
  settings: Settings;
  label: ImportWarning | null;
}

const ls = (): Storage | null => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
};

export function isRememberOn(): boolean {
  try { return ls()?.getItem(KEY_ON) === '1'; } catch { return false; }
}

export function setRemember(on: boolean): void {
  try {
    const s = ls();
    if (!s) return;
    if (on) s.setItem(KEY_ON, '1');
    else { s.removeItem(KEY_ON); s.removeItem(KEY_DATA); }
  } catch { /* storage full or blocked */ }
}

export function save(rows: PersonInput[], settings: Settings, label: ImportWarning | null): boolean {
  try {
    ls()?.setItem(KEY_DATA, JSON.stringify({ v: VERSION, rows: rows.map(({ uid: _uid, ...r }) => r), settings, label } as unknown as Saved));
    return true;
  } catch { return false; }
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.slice(0, max) : '');
const IMPS: Importance[] = ['High', 'Medium', 'Low'];

/** Load and validate saved data. Anything malformed is dropped rather than trusted. */
export function load(currentYear: number): { rows: PersonInput[]; settings: Settings; label: ImportWarning | null } | null {
  try {
    const raw = ls()?.getItem(KEY_DATA);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Saved>;
    if (!d || d.v !== VERSION || !Array.isArray(d.rows)) return null;
    const rows: PersonInput[] = d.rows.slice(0, MAX_PEOPLE).filter(r => r && typeof r === 'object').map(r => {
      const bm = num(r.birthMonth);
      return {
        uid: newUid(),
        id: str(r.id, 60),
        role: str(r.role),
        dept: str(r.dept),
        birthYear: num(r.birthYear) !== null ? Math.round(r.birthYear as number) : null,
        birthMonth: bm !== null && bm >= 1 && bm <= 12 ? Math.round(bm) : null,
        age: num(r.age) !== null ? Math.round(r.age as number) : null,
        importance: IMPS.includes(r.importance) ? r.importance : 'Medium',
        exp: cleanExp(r.exp),
        certs: str(r.certs, 200),
      };
    });
    const def = defaultSettings(currentYear);
    const s = (d.settings ?? {}) as Partial<Settings>;
    const pick = (k: 'ret' | 'hi' | 'med' | 'dom' | 'intl' | 'transfer' | 'ramp') => {
      const v = num(s[k]);
      return v === null ? def[k] : clamp(v, SETTING_LIMITS[k][0], SETTING_LIMITS[k][1]);
    };
    const w = Array.isArray(s.w) && s.w.length === 5 && s.w.every(x => num(x) !== null) ? (s.w.map(x => clamp(x, 0, 1)) as Settings['w']) : def.w;
    const sc = { ...def.sc };
    if (s.sc && typeof s.sc === 'object') (Object.keys(sc) as (keyof typeof sc)[]).forEach(k => { const v = num(s.sc![k]); if (v !== null) { const [lo, hi] = scenarioLimits(k); sc[k] = clamp(v, lo, hi); } });
    // The planning year always follows the calendar, so an old saved list is shown for today.
    const settings: Settings = { ...def, ret: pick('ret'), hi: pick('hi'), med: pick('med'), dom: pick('dom'), intl: pick('intl'), transfer: pick('transfer'), ramp: pick('ramp'), w, sc, year: currentYear };
    const label = Array.isArray(d.label) && typeof d.label[0] === 'string' && ['lblEx', 'lblLoaded'].includes(d.label[0]) ? [d.label[0], ...d.label.slice(1, 2).map(x => str(x, 200))] as ImportWarning : null;
    return { rows, settings, label };
  } catch {
    return null;
  }
}
