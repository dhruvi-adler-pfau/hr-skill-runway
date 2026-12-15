/**
 * Workforce risk calculation. Mirrors the prototype (main.js) and the workbook sheet
 * "Berechnung_Calc" one to one. A server-side port (e.g. WorkforceRiskCalculator.php)
 * must pass the same tests in tests/calc.test.ts.
 */
import { BaMatcher, marketStatus } from './ba';
import { MAX_AGE, MIN_AGE } from './settings';
import type { Band, PersonInput, PersonResult, Route, Settings } from './types';

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Age in the planning year, or null when neither birth year nor age is usable. */
export function ageOf(p: Pick<PersonInput, 'birthYear' | 'age'>, s: Settings): number | null {
  if (isNum(p.birthYear)) return s.year - p.birthYear;
  if (isNum(p.age)) return p.age;
  return null;
}

export type RowIssue = 'role' | 'year' | 'yearRange';

/** Validation per row. A row counts when it has a role and a plausible age. */
export function rowIssues(p: PersonInput, s: Settings): RowIssue[] {
  const out: RowIssue[] = [];
  if (!String(p.role ?? '').trim()) out.push('role');
  const a = ageOf(p, s);
  if (a === null) out.push('year');
  else if (a < MIN_AGE || a > MAX_AGE) out.push('yearRange');
  return out;
}

export const isValidRow = (p: PersonInput, s: Settings) => rowIssues(p, s).length === 0;

/**
 * Months to retirement: exact with birth month, otherwise years × 12.
 * In the current calendar year it counts from today; for another planning year it counts from January of that year.
 */
export function monthsLeft(p: Pick<PersonInput, 'birthYear' | 'birthMonth'>, yearsLeft: number, s: Settings, now: Date): number {
  if (!yearsLeft || !p.birthMonth || !isNum(p.birthYear)) return yearsLeft * 12;
  const fromMonth = s.year === now.getFullYear() ? now.getMonth() + 1 : 1;
  return Math.max(0, (p.birthYear + s.ret - s.year) * 12 + (p.birthMonth - fromMonth));
}

/** Urgency band. If the Medium threshold is set above High, it is capped at High so no band silently disappears. */
export function bandOf(score: number, s: Pick<Settings, 'hi' | 'med'>): Band {
  return score >= s.hi ? 'High' : score >= Math.min(s.med, s.hi) ? 'Medium' : 'Low';
}

/** Grouping key for roles and departments: case and extra spaces do not matter ("Maler" = "maler "). */
export const groupKey = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export interface ComputeOptions {
  matcher: BaMatcher;
  /** Label for rows without a department ("Mein Team" / "My team"). */
  defaultDept: string;
  now?: Date;
}

export function compute(rows: PersonInput[], s: Settings, opt: ComputeOptions): PersonResult[] {
  const now = opt.now ?? new Date();
  const valid = rows
    .map((p, n) => ({ p, n, role: String(p.role).trim(), dept: String(p.dept ?? '').trim() || opt.defaultDept }))
    .filter(x => isValidRow(x.p, s));
  const ages = valid.map(x => ageOf(x.p, s) as number);
  const deptAges = new Map<string, number[]>();
  const roleN = new Map<string, number>();
  valid.forEach((x, i) => {
    const dk = groupKey(x.dept);
    const list = deptAges.get(dk) ?? [];
    list.push(ages[i]);
    deptAges.set(dk, list);
    const rk = groupKey(x.role);
    roleN.set(rk, (roleN.get(rk) ?? 0) + 1);
  });

  return valid.map((x, i) => {
    const age = ages[i];
    const G = x.p.importance === 'High' ? 3 : x.p.importance === 'Medium' ? 2 : 1;
    const yrs = Math.max(0, s.ret - age);
    const da = deptAges.get(groupKey(x.dept)) as number[];
    const deptAvg = da.reduce((a, b) => a + b, 0) / da.length;
    const N = Math.min(100, Math.max(0, (deptAvg - 45) * 5)); // department age
    const P = roleN.get(groupKey(x.role)) ?? 0;
    const Q = P === 1 ? 100 : P === 2 ? 70 : 25; // role depth
    const U = G === 3 && yrs <= 5 ? 100 : G >= 2 && yrs <= 10 ? 70 : yrs <= 15 ? 40 : 10; // urgency
    const close = Math.min(100, Math.max(0, ((15 - yrs) / 15) * 100)); // closeness to retirement
    const risk = Math.round(s.w[0] * close + s.w[1] * ((G / 3) * 100) + s.w[2] * Q + s.w[3] * N + s.w[4] * U);
    const ba = opt.matcher.match(x.role);
    return {
      n: x.n,
      uid: x.p.uid,
      role: x.role,
      dept: x.dept,
      importance: x.p.importance,
      birthYear: isNum(x.p.birthYear) ? x.p.birthYear : null,
      birthMonth: x.p.birthMonth,
      ageNow: age,
      yearsLeft: yrs,
      monthsLeft: monthsLeft(x.p, yrs, s, now),
      risk,
      band: bandOf(risk, s),
      // Calendar year of reaching retirement age (in the past for people who are already older).
      retYear: isNum(x.p.birthYear) ? x.p.birthYear + s.ret : s.year + yrs,
      ba,
      market: marketStatus(ba?.score),
      exp: cleanExp(x.p.exp),
      certs: String(x.p.certs ?? '').trim().slice(0, 200),
    };
  });
}

/** Years of experience: a number from 0 to 60, anything else counts as not given. */
export function cleanExp(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 60 ? Math.round(v) : null;
}

/** Certificates as a list: split on comma, semicolon or line break. */
export function certList(certs: string): string[] {
  return certs.split(/[,;\n]+/).map(c => c.trim()).filter(Boolean);
}

/** The three ways to fill a role and when to start (months left minus lead time). */
export function routes(p: PersonResult, s: Settings): Route[] {
  const handover = p.importance === 'High' ? s.transfer : 0;
  const list: Omit<Route, 'slack'>[] = [
    { kind: 'local', need: s.dom + handover },
    { kind: 'abroad', need: s.intl + handover },
    { kind: 'train', need: s.ramp * 12 },
  ];
  return list.map(r => ({ ...r, slack: p.monthsLeft - r.need }));
}

/** Priority order: risk desc, then years left asc, then input order. */
export function byPriority(a: PersonResult, b: PersonResult): number {
  return b.risk - a.risk || a.yearsLeft - b.yearsLeft || a.n - b.n;
}
