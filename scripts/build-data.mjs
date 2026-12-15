// Builds src/data/ba.generated.json from the editable sources in /data.
// Run: npm run data   (also runs automatically before every build)
// Yearly update: add the new BA rows to data/ba_<year>.csv, set ACTIVE_YEAR, run this script.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ACTIVE_YEAR = 2025;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = ['Fachkraft', 'Spezialist', 'Experte'];

function parseCsv(text) {
  const out = []; let row = [], cur = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); out.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); out.push(row); }
  const head = out.shift();
  return out.filter(r => r.some(Boolean)).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const fail = msg => { console.error('build-data: ' + msg); process.exit(1); };
const csv = parseCsv(readFileSync(join(root, `data/ba_${ACTIVE_YEAR}.csv`), 'utf8'));
const seen = new Set();
const occupations = csv.filter(r => +r.year === ACTIVE_YEAR).map((r, i) => {
  if (!/^[0-9x+]{3,12}$/.test(r.code)) fail(`row ${i + 2}: bad code "${r.code}"`);
  if (!LEVELS.includes(r.skill_level)) fail(`row ${i + 2}: bad skill level "${r.skill_level}"`);
  const score = r.score === '' ? null : Number(r.score);
  if (score !== null && !(score >= 0 && score <= 3)) fail(`row ${i + 2}: score out of range`);
  const key = r.code + '|' + r.skill_level;
  if (seen.has(key)) fail(`duplicate occupation ${key}`);
  seen.add(key);
  return [r.code, r.name, r.skill_level, score];
});

const rules = JSON.parse(readFileSync(join(root, 'data/role_rules.json'), 'utf8'))
  .sort((a, b) => a.order - b.order)
  .map(r => {
    try { new RegExp(r.pattern); } catch (e) { fail(`rule ${r.key}: invalid pattern (${e.message})`); }
    if (!seen.has(r.code + '|' + r.level)) fail(`rule ${r.key}: no BA occupation ${r.code} / ${r.level}`);
    return [r.key, r.pattern, r.code, r.level, r.en, r.closest ? 1 : 0];
  });

const out = {
  year: ACTIVE_YEAR,
  source: 'Bundesagentur für Arbeit, Fachkräfteengpassanalyse ' + ACTIVE_YEAR + ', Deutschland, Berufsuntergruppen',
  occupations,
  rules,
  roles: JSON.parse(readFileSync(join(root, 'data/roles.json'), 'utf8')),
  departments: JSON.parse(readFileSync(join(root, 'data/departments.json'), 'utf8')),
};
writeFileSync(join(root, 'src/data/ba.generated.json'), JSON.stringify(out));
const shortage = occupations.filter(o => o[3] !== null && o[3] >= 2).length;
console.log(`build-data: ${occupations.length} occupations (${shortage} shortage), ${rules.length} rules -> src/data/ba.generated.json`);
