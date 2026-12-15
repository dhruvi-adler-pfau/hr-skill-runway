import { describe, expect, it } from 'vitest';
import de from '../../src/i18n/de.json';
import en from '../../src/i18n/en.json';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const placeholders = (s: unknown) => (typeof s === 'string' ? (s.match(/\{\d\}/g) || []).sort().join() : '');

describe('texts DE / EN', () => {
  it('every key exists in both languages and is not empty', () => {
    const k1 = Object.keys(de).sort(), k2 = Object.keys(en).sort();
    expect(k1.filter(k => !k2.includes(k))).toEqual([]);
    expect(k2.filter(k => !k1.includes(k))).toEqual([]);
    for (const k of k1) {
      expect((de as Record<string, unknown>)[k], 'de.' + k).toBeTruthy();
      expect((en as Record<string, unknown>)[k], 'en.' + k).toBeTruthy();
    }
  });
  it('placeholders match between languages', () => {
    for (const k of Object.keys(de)) expect(placeholders((en as Record<string, unknown>)[k]), k).toBe(placeholders((de as Record<string, unknown>)[k]));
  });
  it('every key used in the code exists', () => {
    const files: string[] = [];
    const walk = (d: string) => readdirSync(d).forEach(f => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) && files.push(p); });
    walk('src');
    const used = new Set<string>();
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([A-Za-z0-9_]+)'/g)) used.add(m[1]);
    expect([...used].filter(k => !(k in de))).toEqual([]);
  });
});
