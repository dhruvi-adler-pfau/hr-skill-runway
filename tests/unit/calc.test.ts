import { describe, expect, it } from 'vitest';
import data from '../../src/data/ba.generated.json';
import sample from '../../data/sample_employees.json';
import { BaMatcher, marketStatus, type BaData } from '../../src/core/ba';
import { compute, monthsLeft, routes, rowIssues } from '../../src/core/calc';
import { metrics, marketGroups, priorityList, retirementByYear, scenario, turnover } from '../../src/core/analysis';
import { defaultSettings } from '../../src/core/settings';
import type { Importance, PersonInput } from '../../src/core/types';

const matcher = new BaMatcher(data as unknown as BaData);
const S = defaultSettings(2026);
const NOW = new Date(2026, 0, 15);
const SMALL_IDS = ['BEE-001', 'BEE-004', 'BEE-006', 'BEE-009', 'BEE-013', 'BEE-014', 'BEE-016', 'BEE-021', 'BEE-024', 'BEE-030', 'BEE-041', 'BEE-046'];

const toInput = (x: (typeof sample)[number], i: number): PersonInput => ({
  uid: 'u' + i, id: x.id, role: x.role, dept: x.department, birthYear: x.birthYear, birthMonth: null, age: null, importance: x.importance as Importance,
});
const run = (rows: PersonInput[], s = S) => compute(rows, s, { matcher, defaultDept: 'Mein Team', now: NOW });

describe('handover section 12: reference results (year 2026, no birth months)', () => {
  it('12-person example: 12 / 1 / 4 / 6 / 6', () => {
    const m = metrics(run(sample.filter(x => SMALL_IDS.includes(x.id)).map(toInput)));
    expect([m.people, m.r2, m.r5, m.r10, m.high]).toEqual([12, 1, 4, 6, 6]);
  });
  it('50-person example: 50 / 2 / 7 / 14 / 9', () => {
    const m = metrics(run(sample.map(toInput)));
    expect([m.people, m.r2, m.r5, m.r10, m.high]).toEqual([50, 2, 7, 14, 9]);
  });
});

const person = (o: Partial<PersonInput>): PersonInput => ({ uid: 'x', id: '', role: 'Elektroniker', dept: '', birthYear: 1970, birthMonth: null, age: null, importance: 'Medium', ...o });

describe('calculation details', () => {
  it('age from birth year, else from age; years left never negative', () => {
    const [a, b, c] = run([person({ birthYear: 1960 }), person({ birthYear: null, age: 50 }), person({ birthYear: 1955 })]);
    expect([a.ageNow, a.yearsLeft]).toEqual([66, 1]);
    expect([b.ageNow, b.yearsLeft]).toEqual([50, 17]);
    expect(c.yearsLeft).toBe(0);
  });

  it('risk index formula for a single High-importance person', () => {
    // age 62 → yrs 5: close = 66.67, importance 100, depth (1 person) 100, dept age (62-45)*5=85, urgency 100
    const [r] = run([person({ birthYear: 1964, importance: 'High' })]);
    expect(r.risk).toBe(Math.round(0.3 * (10 / 15) * 100 + 0.25 * 100 + 0.2 * 100 + 0.15 * 85 + 0.1 * 100));
    expect(r.band).toBe('High');
  });

  it('role depth: 1 → 100, 2 → 70, 3+ → 25', () => {
    const base = { birthYear: 1990, importance: 'Low' as const, dept: 'A' };
    const one = run([person({ ...base, role: 'X' })])[0].risk;
    const two = run([person({ ...base, role: 'X' }), person({ ...base, role: 'X' })])[0].risk;
    const three = run([0, 1, 2].map(() => person({ ...base, role: 'X' })))[0].risk;
    expect(one - two).toBe(Math.round(0.2 * 30));
    expect(two - three).toBe(Math.round(0.2 * 45));
  });

  it('months left uses birth month when given', () => {
    // born May 1961, retires May 2028; today Jan 2026 → 28 months
    expect(monthsLeft({ birthYear: 1961, birthMonth: 5 }, 2, S, NOW)).toBe(28);
    expect(monthsLeft({ birthYear: 1961, birthMonth: null }, 2, S, NOW)).toBe(24);
  });

  it('routes: local/abroad add handover for High importance, training does not', () => {
    const [r] = run([person({ birthYear: 1964, importance: 'High' })]);
    expect(routes(r, S).map(x => [x.kind, x.need, x.slack])).toEqual([['local', 18, 42], ['abroad', 24, 36], ['train', 36, 24]]);
  });

  it('rows without role or year, or with implausible age, are not counted', () => {
    expect(rowIssues(person({ role: ' ' }), S)).toEqual(['role']);
    expect(rowIssues(person({ birthYear: null }), S)).toEqual(['year']);
    expect(rowIssues(person({ birthYear: 1900 }), S)).toEqual(['yearRange']);
    expect(rowIssues(person({ birthYear: 2020 }), S)).toEqual(['yearRange']);
    expect(run([person({ role: '' }), person({})]).length).toBe(1);
  });

  it('priority list sorted by risk then years left; filter by band', () => {
    const M = run(sample.map(toInput));
    const all = priorityList(M, 'All');
    for (let i = 1; i < all.length; i++) expect(all[i - 1].risk >= all[i].risk).toBe(true);
    expect(priorityList(M, 'High').length).toBe(9);
  });

  it('chart buckets cover 15 years and match r10', () => {
    const M = run(sample.map(toInput));
    const bars = retirementByYear(M, S);
    expect(bars.filter(b => b.offset <= 10).reduce((a, b) => a + b.count, 0)).toBe(metrics(M).r10);
  });

  it('scenario uses the standard settings', () => {
    const sc = scenario(run(sample.map(toInput)), S);
    expect(sc.addDemand).toBe(10);
    expect(sc.gap).toBeCloseTo(sc.netGrowth + sc.buffer + sc.retiring - sc.apprentices - sc.intl - sc.dom, 1);
  });

  it('market groups put matched occupations first, sorted by score', () => {
    const groups = marketGroups(run(sample.map(toInput)));
    const matched = groups.filter(g => g.ba);
    for (let i = 1; i < matched.length; i++) expect((matched[i - 1].ba!.score ?? 0) >= (matched[i].ba!.score ?? 0)).toBe(true);
    expect(groups.reduce((a, g) => a + g.people, 0)).toBe(50);
  });
});

describe('BA matching and labels', () => {
  it('exact BA name (any case) wins, highest score level', () => {
    const m = matcher.match('berufe in der landwirtschaft (ohne spezialisierung)');
    expect(m?.via).toBe('exact');
    expect(m?.score).toBe(2.3);
  });
  it('first matching rule is used, closest flag kept', () => {
    expect(matcher.match('Bauleiter Tiefbau')?.via).toBe('tiefsup');
    expect(matcher.match('Elektromeister')?.via).toBe('bauel');
    expect(matcher.match('Industriemechaniker/in')?.closest).toBe(true);
    expect(matcher.match('Koch/Köchin')?.via).toBe('koch');
    expect(matcher.match('Kochlöffelhersteller')).toBeNull();
  });
  it('no match → not rated', () => {
    expect(matcher.match('Astronaut')).toBeNull();
    expect(marketStatus(null)).toBe('Nodata');
  });
  it('label thresholds', () => {
    expect([2.5, 2.4, 2.0, 1.9, 1.5, 1.4].map(marketStatus)).toEqual(['Strong', 'Shortage', 'Shortage', 'Watch', 'Watch', 'None']);
  });
  it('data: 519 occupations, 157 shortage', () => {
    expect(matcher.occupations.length).toBe(519);
    expect(matcher.occupations.filter(o => (o.score ?? 0) >= 2).length).toBe(157);
  });
});

describe('review fixes', () => {
  it('months left follow the planning year, not today', () => {
    const s = { ...S, year: 2030 };
    const [r] = compute([person({ birthYear: 1968, birthMonth: 6 })], s, { matcher, defaultDept: 'X', now: NOW });
    expect(r.yearsLeft).toBe(5);
    expect(r.monthsLeft).toBe(65);
  });
  it('a Medium threshold above High does not remove the Medium band', () => {
    const M = run(sample.map(toInput), { ...S, hi: 30, med: 60 });
    expect(M.some(e => e.band === 'Medium') || M.every(e => e.risk >= 30)).toBe(true);
  });
  it('scenario never returns Infinity or NaN', () => {
    const M = run(sample.map(toInput));
    for (const prod of [-100, -99, -90]) for (const growth of [-100, 0]) {
      const r = scenario(M, { ...S, sc: { ...S.sc, prod, growth } });
      Object.values(r).forEach(v => expect(Number.isFinite(v)).toBe(true));
    }
  });
  it('roles and departments group regardless of case and spaces', () => {
    const a = run([person({ role: 'Maler', dept: 'Bau', birthYear: 1990, importance: 'Low' }), person({ role: 'maler ', dept: 'bau', birthYear: 1990, importance: 'Low' })]);
    const b = run([person({ role: 'Maler', dept: 'Bau', birthYear: 1990, importance: 'Low' }), person({ role: 'Maler', dept: 'Bau', birthYear: 1990, importance: 'Low' })]);
    expect(a.map(x => x.risk)).toEqual(b.map(x => x.risk));
  });
  it('people past retirement age show their real retirement year', () => {
    const [r] = run([person({ birthYear: 1956 })]);
    expect(r.yearsLeft).toBe(0);
    expect(r.retYear).toBe(2023);
  });
});

describe('turnover by role', () => {
  const team = () => run([
    person({ role: 'Maler', birthYear: 1990 }), person({ role: 'maler ', birthYear: 1985 }), person({ role: 'Maler', birthYear: 1961 }), person({ role: 'Maler', birthYear: 1995 }),
    person({ role: 'Elektroniker', birthYear: 1980 }),
  ]);
  it('rate = leavers ÷ people; retirees are not counted twice', () => {
    const t = turnover(team(), { maler: 1 }, 5);
    const maler = t.rows.find(r => r.key === 'maler')!;
    expect([maler.people, maler.rate, maler.retiring]).toEqual([4, 25, 1]);
    // 3 people stay past the horizon × 25 % × 5 years
    expect(maler.leaving).toBe(3.8);
    expect(maler.replace).toBe(4.8);
    expect(t.rate).toBe(25);
  });
  it('roles without a number use the fallback rate and are marked as assumed', () => {
    const t = turnover(team(), {}, 1, 10);
    const el = t.rows.find(r => r.key === 'elektroniker')!;
    expect([el.rate, el.assumed, el.leaving]).toEqual([10, true, 0.1]);
    expect(t.rate).toBeNull();
  });
  it('no leavers and no fallback: only retirements', () => {
    const t = turnover(team(), {}, 5);
    expect([t.leaving, t.replace]).toEqual([0, 1]);
  });
});
