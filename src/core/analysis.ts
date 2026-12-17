import { bandOf, byPriority, certList, groupKey, routes } from './calc';
import { isTight, marketStatus } from './ba';
import type { BaMatch, Band, MarketStatus, PersonResult, Settings } from './types';

export interface Metrics {
  people: number;
  r2: number;
  r5: number;
  r10: number;
  high: number;
  /** People in shortage occupations among the top 5 by priority. */
  topTight: number;
  topCount: number;
  /** People retiring within 2 years, soonest first. */
  within2: PersonResult[];
}

export function metrics(M: PersonResult[]): Metrics {
  const top = M.slice().sort(byPriority).slice(0, 5);
  return {
    people: M.length,
    r2: M.filter(e => e.yearsLeft <= 2).length,
    r5: M.filter(e => e.yearsLeft <= 5).length,
    r10: M.filter(e => e.yearsLeft <= 10).length,
    high: M.filter(e => e.band === 'High').length,
    topTight: top.filter(e => isTight(e.market)).length,
    topCount: top.length,
    within2: M.filter(e => e.yearsLeft <= 2).sort((a, b) => a.yearsLeft - b.yearsLeft),
  };
}

export function priorityList(M: PersonResult[], band: Band | 'All'): PersonResult[] {
  const a = M.slice().sort(byPriority);
  return band === 'All' ? a : a.filter(e => e.band === band);
}

export interface MarketGroup {
  key: string;
  ba: BaMatch | null;
  /** Role as typed, for rows without a BA match. */
  role: string | null;
  status: MarketStatus;
  people: number;
  r10: number;
}

/** People grouped by BA occupation (code + level), unmatched roles listed after. Sorted by score, then retiring. */
export function marketGroups(M: PersonResult[]): MarketGroup[] {
  const g = new Map<string, MarketGroup>();
  const miss = new Map<string, MarketGroup>();
  for (const e of M) {
    if (e.ba) {
      const key = e.ba.code + '|' + e.ba.level;
      let x = g.get(key);
      if (!x) g.set(key, (x = { key, ba: e.ba, role: null, status: marketStatus(e.ba.score), people: 0, r10: 0 }));
      if (x.ba?.closest && !e.ba.closest) x.ba = e.ba; // prefer a direct match label
      x.people++;
      if (e.yearsLeft <= 10) x.r10++;
    } else {
      const rk = groupKey(e.role);
      let x = miss.get(rk);
      if (!x) miss.set(rk, (x = { key: 'role:' + rk, ba: null, role: e.role, status: 'Nodata', people: 0, r10: 0 }));
      x.people++;
      if (e.yearsLeft <= 10) x.r10++;
    }
  }
  const sc = (x: MarketGroup) => x.ba?.score ?? 0;
  return [...g.values()].sort((a, b) => sc(b) - sc(a) || b.r10 - a.r10).concat([...miss.values()]);
}

export interface ChartBar {
  /** Years from now (0 = this year / already at retirement age). */
  offset: number;
  year: number;
  count: number;
  people: PersonResult[];
}

/** People reaching retirement age per year for the next 15 years. Year 0 is shown only when someone is already there. */
export function retirementByYear(M: PersonResult[], s: Settings): ChartBar[] {
  const bars: ChartBar[] = [];
  for (let y = 0; y <= 15; y++) {
    const people = M.filter(e => e.yearsLeft === y).sort((a, b) => b.risk - a.risk);
    bars.push({ offset: y, year: s.year + y, count: people.length, people });
  }
  return bars[0].count > 0 ? bars : bars.slice(1);
}

export interface DeptRow {
  dept: string;
  avg: number;
  band: Band;
  people: number;
  leaving: number;
}

export function departments(M: PersonResult[], s: Settings, horizon: number, limit = 5): DeptRow[] {
  const d = new Map<string, PersonResult[]>();
  for (const e of M) { const k = groupKey(e.dept); d.set(k, [...(d.get(k) ?? []), e]); }
  return [...d.values()]
    .map(list => {
      const avg = list.reduce((a, e) => a + e.risk, 0) / list.length;
      return { dept: list[0].dept, avg, band: bandOf(avg, s), people: list.length, leaving: list.filter(e => e.yearsLeft <= horizon).length };
    })
    .sort((a, b) => b.avg - a.avg)
    .slice(0, limit);
}

/** One decimal; anything not finite becomes 0 so the page never shows Infinity or NaN. */
const r1 = (n: number) => (Number.isFinite(n) ? Math.round((n + 1e-9) * 10) / 10 : 0);

export interface ScenarioResult {
  addDemand: number;
  netGrowth: number;
  retiring: number;
  buffer: number;
  apprentices: number;
  intl: number;
  dom: number;
  gap: number;
}

/** "What if" estimate for the next 10 years (prototype renderScenario). */
export function scenario(M: PersonResult[], s: Settings): ScenarioResult {
  const c = s.sc, n = M.length, g = Math.max(-1, c.growth / 100), p = Math.max(-0.9, c.prod / 100);
  const addDemand = r1(n * g);
  const netGrowth = r1(n * ((1 + g) / (1 + p) - 1));
  const retiring = M.filter(e => Math.max(0, c.sage - e.ageNow) <= 10).length;
  const buffer = c.loss;
  const apprentices = r1(s.ramp > 0 ? c.app * (1 / s.ramp) : c.app);
  const intl = r1(c.intl * (Math.max(0, 12 - s.intl) / 12));
  const dom = r1(c.dom * (Math.max(0, 12 - s.dom) / 12));
  return { addDemand, netGrowth, retiring, buffer, apprentices, intl, dom, gap: r1(netGrowth + buffer + retiring - apprentices - intl - dom) };
}

/* ---------------- report: age structure ---------------- */

export interface AgeBand {
  /** Lower bound (inclusive); null = no lower bound. */
  from: number | null;
  /** Upper bound (inclusive); null = no upper bound. */
  to: number | null;
  count: number;
  /** Percent of the team, rounded. */
  share: number;
}

export interface AgeStructure {
  bands: AgeBand[];
  avg: number;
  median: number;
  /** People aged 55 or older. */
  over55: number;
  /** People younger than 35. */
  under35: number;
}

const AGE_BANDS: [number | null, number | null][] = [[null, 24], [25, 34], [35, 44], [45, 54], [55, 59], [60, null]];

export function ageStructure(M: PersonResult[]): AgeStructure {
  const ages = M.map(e => e.ageNow).sort((a, b) => a - b);
  const n = ages.length;
  const bands = AGE_BANDS.map(([from, to]) => {
    const count = ages.filter(a => (from === null || a >= from) && (to === null || a <= to)).length;
    return { from, to, count, share: n ? Math.round((count / n) * 100) : 0 };
  });
  const median = !n ? 0 : n % 2 ? ages[(n - 1) / 2] : (ages[n / 2 - 1] + ages[n / 2]) / 2;
  return {
    bands,
    avg: n ? r1(ages.reduce((a, b) => a + b, 0) / n) : 0,
    median: r1(median),
    over55: ages.filter(a => a >= 55).length,
    under35: ages.filter(a => a < 35).length,
  };
}

/* ---------------- report: risk by role ---------------- */

export interface RoleRow {
  key: string;
  role: string;
  people: number;
  avgAge: number;
  /** Highest risk score in the role. */
  maxRisk: number;
  band: Band;
  /** Earliest calendar year someone in the role reaches retirement age. */
  firstRet: number;
  /** People in the role reaching retirement age within 10 years. */
  r10: number;
  /** Only one person holds this role. */
  single: boolean;
  market: MarketStatus;
}

/** People grouped by role (as typed, ignoring case and spaces). Most urgent first. */
export function roleRisk(M: PersonResult[], s: Settings): RoleRow[] {
  const g = new Map<string, PersonResult[]>();
  for (const e of M) { const k = groupKey(e.role); g.set(k, [...(g.get(k) ?? []), e]); }
  return [...g.entries()]
    .map(([key, list]) => {
      const maxRisk = Math.max(...list.map(e => e.risk));
      const top = list.slice().sort(byPriority)[0];
      return {
        key,
        role: top.role,
        people: list.length,
        avgAge: r1(list.reduce((a, e) => a + e.ageNow, 0) / list.length),
        maxRisk,
        band: bandOf(maxRisk, s),
        firstRet: Math.min(...list.map(e => e.retYear)),
        r10: list.filter(e => e.yearsLeft <= 10).length,
        single: list.length === 1,
        market: top.market,
      };
    })
    .sort((a, b) => b.maxRisk - a.maxRisk || a.firstRet - b.firstRet || a.role.localeCompare(b.role));
}

/* ---------------- report: what would be lost ---------------- */

export interface LossRow {
  e: PersonResult;
  certs: string[];
  /** Everyone in this role leaves within the horizon: nobody is left who does the job. */
  emptied: boolean;
}

export interface KnowledgeLoss {
  horizon: number;
  rows: LossRow[];
  /** Years of experience leaving within 5 years and within the horizon (only people with a value). */
  years5: number;
  yearsAll: number;
  /** People leaving within the horizon who have a years-of-experience value. */
  withExp: number;
  /** Certificates leaving within the horizon, most frequent first. */
  certs: [string, number][];
  /** Roles left with nobody. */
  emptiedRoles: string[];
  /** Whether anyone in the team has experience or certificates entered. */
  hasDetail: boolean;
}

export function knowledgeLoss(M: PersonResult[], horizon = 10): KnowledgeLoss {
  const byRole = new Map<string, PersonResult[]>();
  for (const e of M) { const k = groupKey(e.role); byRole.set(k, [...(byRole.get(k) ?? []), e]); }
  const leaving = M.filter(e => e.yearsLeft <= horizon).sort((a, b) => a.yearsLeft - b.yearsLeft || b.risk - a.risk || a.n - b.n);
  const emptiedKeys = new Set([...byRole.entries()].filter(([, l]) => l.every(e => e.yearsLeft <= horizon)).map(([k]) => k));
  const rows = leaving.map(e => ({ e, certs: certList(e.certs), emptied: emptiedKeys.has(groupKey(e.role)) }));
  const certCount = new Map<string, { label: string; n: number }>();
  for (const r of rows) for (const c of r.certs) {
    const k = groupKey(c);
    const x = certCount.get(k) ?? { label: c, n: 0 };
    x.n++;
    certCount.set(k, x);
  }
  const sum = (list: PersonResult[]) => list.reduce((a, e) => a + (e.exp ?? 0), 0);
  return {
    horizon,
    rows,
    years5: sum(leaving.filter(e => e.yearsLeft <= 5)),
    yearsAll: sum(leaving),
    withExp: leaving.filter(e => e.exp !== null).length,
    certs: [...certCount.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).map(x => [x.label, x.n]),
    emptiedRoles: [...emptiedKeys].map(k => (byRole.get(k) as PersonResult[])[0].role),
    hasDetail: M.some(e => e.exp !== null || e.certs !== ''),
  };
}

/* ---------------- report: replacement timeline ---------------- */

export interface TimelineRow {
  e: PersonResult;
  /** Months from now when the local search should start (negative = already late). */
  start: number;
  /** Months from now until retirement age. */
  end: number;
  /** Months from now when an internal trainee would have to start. */
  trainStart: number;
}

/** People with High or Medium urgency who reach retirement age within the horizon, most urgent first. */
export function replacementTimeline(M: PersonResult[], s: Settings, horizonYears = 10, limit = 20): { rows: TimelineRow[]; more: number } {
  const all = M.filter(e => e.band !== 'Low' && e.yearsLeft <= horizonYears).sort(byPriority);
  const rows = all.slice(0, limit).map(e => {
    const [local, , train] = routes(e, s);
    return { e, start: local.slack, end: e.monthsLeft, trainStart: train.slack };
  });
  return { rows, more: all.length - rows.length };
}

/* ---------------- turnover (churn) by role ---------------- */

export interface TurnoverRow {
  /** groupKey of the role. */
  key: string;
  role: string;
  people: number;
  /** People who left this role in the last 12 months for reasons other than retirement; null = not entered. */
  leavers: number | null;
  /** Yearly turnover rate in percent (leavers ÷ people), or the fallback rate when no number was entered. */
  rate: number;
  /** true when the rate is the fallback, not the role's own number. */
  assumed: boolean;
  /** People reaching retirement age within the horizon. */
  retiring: number;
  /** Expected leavers within the horizon at this rate (excluding retirements). */
  leaving: number;
  /** Retiring + leaving: people to replace within the horizon. */
  replace: number;
}

export interface Turnover {
  rows: TurnoverRow[];
  people: number;
  leavers: number;
  /** Team-wide yearly turnover rate in percent, from the roles that have a number; null when none has. */
  rate: number | null;
  retiring: number;
  leaving: number;
  replace: number;
}

/**
 * Turnover rate per role and the replacement need it adds to retirements.
 * Rate = leavers in the last 12 months ÷ people in the role today. Expected leavers over the horizon
 * assume each vacancy is filled again, so the team size and the rate stay the same:
 * people × rate × years. People already counted as retiring are not counted twice.
 */
export function turnover(M: PersonResult[], leavers: Record<string, number>, horizonYears: number, fallbackRate = 0): Turnover {
  const groups = new Map<string, { role: string; people: number; retiring: number }>();
  for (const e of M) {
    const k = groupKey(e.role);
    const g = groups.get(k) ?? { role: e.role, people: 0, retiring: 0 };
    g.people++;
    if (e.yearsLeft <= horizonYears) g.retiring++;
    groups.set(k, g);
  }
  const rows: TurnoverRow[] = [...groups].map(([key, g]) => {
    const own = Number.isFinite(leavers[key]) && leavers[key] >= 0 ? leavers[key] : null;
    const rate = own !== null ? (own / g.people) * 100 : Math.max(0, fallbackRate);
    // Only people who are still there can leave: those retiring within the horizon are left out.
    const leaving = r1(Math.max(0, g.people - g.retiring) * (rate / 100) * horizonYears);
    return { key, role: g.role, people: g.people, leavers: own, rate: r1(rate), assumed: own === null, retiring: g.retiring, leaving, replace: r1(g.retiring + leaving) };
  });
  rows.sort((a, b) => b.replace - a.replace || b.people - a.people || a.role.localeCompare(b.role));
  const sum = (f: (r: TurnoverRow) => number) => r1(rows.reduce((a, r) => a + f(r), 0));
  const withOwn = rows.filter(r => !r.assumed);
  const ownPeople = withOwn.reduce((a, r) => a + r.people, 0);
  const ownLeavers = withOwn.reduce((a, r) => a + (r.leavers ?? 0), 0);
  return {
    rows,
    people: sum(r => r.people),
    leavers: ownLeavers,
    rate: ownPeople ? r1((ownLeavers / ownPeople) * 100) : null,
    retiring: sum(r => r.retiring),
    leaving: sum(r => r.leaving),
    replace: sum(r => r.replace),
  };
}
