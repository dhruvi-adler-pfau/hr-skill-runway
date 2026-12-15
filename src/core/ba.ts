import type { BaMatch, BaOccupation, MarketStatus, SkillLevel } from './types';

/** Compact data shape produced by scripts/build-data.mjs */
export interface BaData {
  year: number;
  source: string;
  occupations: [string, string, string, number | null][];
  rules: [string, string, string, string, string, number][];
  roles: { de: string; en: string; roles: { de: string; en: string }[] }[];
  departments: { de: string; en: string }[];
}

interface CompiledRule {
  key: string;
  re: RegExp;
  occ: BaOccupation;
  en: string;
  closest: boolean;
}

/**
 * Matches a free-text job title to a BA occupation (handover section 6):
 * 1) exact BA name (case-insensitive), highest score if several skill levels exist;
 * 2) first matching rule (regular expression on the lower-case title);
 * 3) otherwise null ("Noch nicht eingestuft").
 */
export class BaMatcher {
  readonly occupations: BaOccupation[];
  readonly names: string[];
  private readonly byName = new Map<string, BaOccupation>();
  private readonly rules: CompiledRule[];
  private readonly cache = new Map<string, BaMatch | null>();

  constructor(data: BaData) {
    this.occupations = data.occupations.map(([code, name, level, score]) => ({ code, name, level: level as SkillLevel, score }));
    for (const o of this.occupations) {
      const k = o.name.trim().toLowerCase();
      const prev = this.byName.get(k);
      if (!prev || (o.score ?? 0) > (prev.score ?? 0)) this.byName.set(k, o);
    }
    this.names = Array.from(new Set(this.occupations.map(o => o.name))).sort((a, b) => a.localeCompare(b, 'de'));
    const byKey = new Map(this.occupations.map(o => [o.code + '|' + o.level, o]));
    this.rules = data.rules.map(([key, pattern, code, level, en, closest]) => {
      const occ = byKey.get(code + '|' + level);
      if (!occ) throw new Error(`BA rule ${key} points to a missing occupation`);
      return { key, re: new RegExp(pattern), occ, en, closest: closest === 1 };
    });
  }

  match(role: string): BaMatch | null {
    const r = String(role ?? '').trim().toLowerCase();
    if (!r) return null;
    const hit = this.cache.get(r);
    if (hit !== undefined) return hit;
    let result: BaMatch | null = null;
    const exact = this.byName.get(r);
    if (exact) result = { ...exact, en: null, closest: false, via: 'exact' };
    else {
      const rule = this.rules.find(x => x.re.test(r));
      if (rule) result = { ...rule.occ, en: rule.en, closest: rule.closest, via: rule.key };
    }
    this.cache.set(r, result);
    return result;
  }
}

/** Label grouping used in the tool. 2.5+ is our own "severe" group. */
export function marketStatus(score: number | null | undefined): MarketStatus {
  if (score === null || score === undefined) return 'Nodata';
  if (score >= 2.5) return 'Strong';
  if (score >= 2.0) return 'Shortage';
  if (score >= 1.5) return 'Watch';
  return 'None';
}

export const isTight = (s: MarketStatus) => s === 'Strong' || s === 'Shortage';
