import { describe, expect, it } from 'vitest';
import data from '../../src/data/ba.generated.json';
import sample from '../../data/sample_employees.json';
import { BaMatcher, type BaData } from '../../src/core/ba';
import { certList, cleanExp, compute } from '../../src/core/calc';
import { ageStructure, knowledgeLoss, replacementTimeline, roleRisk } from '../../src/core/analysis';
import { csvToRecords, mapRecords, templateCsv } from '../../src/core/importer';
import { teamCsv } from '../../src/core/exporter';
import { defaultSettings } from '../../src/core/settings';
import type { Importance, PersonInput } from '../../src/core/types';

const matcher = new BaMatcher(data as unknown as BaData);
const S = defaultSettings(2026);
const NOW = new Date(2026, 0, 15);
const run = (rows: PersonInput[], s = S) => compute(rows, s, { matcher, defaultDept: 'Mein Team', now: NOW });
const person = (o: Partial<PersonInput>): PersonInput => ({ uid: 'x', id: '', role: 'Elektroniker', dept: 'A', birthYear: 1970, birthMonth: null, age: null, importance: 'Medium', ...o });
const all50 = run(sample.map((x, i) => person({ uid: 'u' + i, role: x.role, dept: x.department, birthYear: x.birthYear, importance: x.importance as Importance })));

describe('age structure', () => {
  it('counts every person in exactly one band', () => {
    const a = ageStructure(all50);
    expect(a.bands.reduce((n, b) => n + b.count, 0)).toBe(50);
    expect(a.over55).toBe(a.bands.filter(b => b.from !== null && b.from >= 55).reduce((n, b) => n + b.count, 0));
  });
  it('average and median', () => {
    const a = ageStructure(run([person({ birthYear: 2000 }), person({ birthYear: 1990 }), person({ birthYear: 1960 })]));
    expect(a.median).toBe(36);
    expect(a.avg).toBe(42.7);
    expect(a.bands.map(b => b.count)).toEqual([0, 1, 1, 0, 0, 1]);
  });
  it('empty team does not divide by zero', () => {
    expect(ageStructure([])).toMatchObject({ avg: 0, median: 0, over55: 0 });
  });
});

describe('risk by role', () => {
  it('groups roles regardless of case and spaces and flags single holders', () => {
    const r = roleRisk(run([person({ role: 'Maurer', birthYear: 1962 }), person({ role: ' maurer ', birthYear: 1990 }), person({ role: 'Elektromeister', birthYear: 1961, importance: 'High' })]), S);
    expect(r).toHaveLength(2);
    const maurer = r.find(x => x.key === 'maurer')!;
    expect(maurer).toMatchObject({ people: 2, single: false, firstRet: 2029, r10: 1, avgAge: 50 });
    expect(r.find(x => x.key === 'elektromeister')!.single).toBe(true);
    expect(r[0].maxRisk).toBeGreaterThanOrEqual(r[1].maxRisk);
  });
});

describe('what would be lost', () => {
  const team = run([
    person({ role: 'Meister', birthYear: 1961, exp: 30, certs: 'Meisterbrief, Schweißschein' }),
    person({ role: 'Maurer', birthYear: 1965, exp: 20, certs: 'meisterbrief' }),
    person({ role: 'Maurer', birthYear: 1995, exp: 5 }),
    person({ role: 'Helfer', birthYear: 1968 }),
  ]);
  const l = knowledgeLoss(team, 10);
  it('lists people reaching retirement age within the horizon, soonest first', () => {
    expect(l.rows.map(r => r.e.role)).toEqual(['Meister', 'Maurer', 'Helfer']);
  });
  it('adds up experience and counts certificates case-insensitively', () => {
    expect(l.yearsAll).toBe(50);
    expect(l.years5).toBe(30);
    expect(l.withExp).toBe(2);
    expect(l.certs).toEqual([['Meisterbrief', 2], ['Schweißschein', 1]]);
  });
  it('a role is left empty only when everyone in it leaves', () => {
    expect(l.emptiedRoles.sort()).toEqual(['Helfer', 'Meister']);
    expect(l.rows.find(r => r.e.role === 'Maurer')!.emptied).toBe(false);
  });
  it('knows whether any detail was entered', () => {
    expect(l.hasDetail).toBe(true);
    expect(knowledgeLoss(run([person({ birthYear: 1961 })])).hasDetail).toBe(false);
  });
});

describe('replacement timeline', () => {
  it('only High and Medium urgency within 10 years, start = months left minus local lead time', () => {
    const t = replacementTimeline(all50, S, 10, 20);
    expect(t.rows.length).toBeGreaterThan(0);
    for (const r of t.rows) {
      expect(r.e.band).not.toBe('Low');
      expect(r.e.yearsLeft).toBeLessThanOrEqual(10);
      expect(r.end).toBe(r.e.monthsLeft);
      expect(r.start).toBe(r.e.monthsLeft - S.dom - (r.e.importance === 'High' ? S.transfer : 0));
    }
  });
  it('limits the rows and reports how many more there are', () => {
    const t = replacementTimeline(all50, S, 10, 3);
    expect(t.rows).toHaveLength(3);
    expect(t.more).toBe(replacementTimeline(all50, S, 10, 999).rows.length - 3);
  });
});

describe('experience and certificates: input, import and export', () => {
  it('cleanExp keeps 0–60 and drops the rest', () => {
    expect([cleanExp(0), cleanExp(12.4), cleanExp(60), cleanExp(61), cleanExp(-1), cleanExp('5'), cleanExp(NaN), cleanExp(undefined)]).toEqual([0, 12, 60, null, null, null, null, null]);
  });
  it('certList splits on comma, semicolon and line breaks', () => {
    expect(certList(' Meisterbrief ; Schweißschein,\nStapler ,, ')).toEqual(['Meisterbrief', 'Schweißschein', 'Stapler']);
  });
  it('imports German and English headers', () => {
    const de = mapRecords(csvToRecords('Beruf;Geburtsjahr;Berufserfahrung (Jahre);Zertifikate\nMaurer;1970;25;Meisterbrief\nHelfer;1990;99;\n'));
    expect(de.rows.map(r => [r.exp, r.certs])).toEqual([[25, 'Meisterbrief'], [null, '']]);
    const en = mapRecords(csvToRecords('Role,Birth Year,Years of Experience,Certificates\nMason,1970,"12,5","A; B"\n'));
    expect(en.rows[0]).toMatchObject({ exp: 13, certs: 'A; B' });
  });
  it('team export round-trips, and the template is importable', () => {
    const rows = [person({ role: 'Maurer', exp: 7, certs: 'Meisterbrief, Stapler' })];
    for (const lang of ['de', 'en'] as const) {
      const back = mapRecords(csvToRecords(teamCsv(rows, lang, 2026))).rows[0];
      expect(back).toMatchObject({ role: 'Maurer', birthYear: 1970, exp: 7, certs: 'Meisterbrief, Stapler' });
      // the template's headings read the same columns the team export writes
      expect(csvToRecords(templateCsv(lang) + teamCsv(rows, lang, 2026).replace(/^\uFEFF[^\n]*\n/, '')).length).toBe(1);
      expect(mapRecords(csvToRecords(templateCsv(lang) + teamCsv(rows, lang, 2026).replace(/^\uFEFF[^\n]*\n/, ''))).rows[0]).toMatchObject({ role: 'Maurer', exp: 7 });
    }
  });
  it('carries the fields into the results', () => {
    const [r] = run([person({ exp: 70, certs: '  X  ' })]);
    expect(r.exp).toBeNull();
    expect(r.certs).toBe('X');
  });
});
