// Release gate: run after "npm run build" (npm run release does both).
// Fails while the build is not fit to go live, so a draft cannot be deployed by accident.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const problems = [];

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const htmlFiles = walk(dist).filter(f => f.endsWith('.html'));

// 1. Legal pages: every [placeholder] (rendered as <mark class="ph">) must be filled in src/pages/LegalPage.tsx,
//    and the draft note removed, before an Impressum / Datenschutzerklärung may go online.
for (const f of htmlFiles) {
  const html = readFileSync(f, 'utf8');
  const placeholders = html.match(/<mark class="ph">/g)?.length ?? 0;
  if (placeholders) problems.push(`${relative(dist, f)}: ${placeholders} unfilled [placeholder](s) in the legal text`);
  if (/class="draft"/.test(html)) problems.push(`${relative(dist, f)}: still marked as a draft`);
}

// 2. Canonical, hreflang and sitemap URLs must point at the real host.
if (!process.env.VITE_SITE_URL) problems.push('VITE_SITE_URL is not set: canonical, hreflang and sitemap URLs fall back to https://www.wings49.com');

// 3. No external origins in the built pages or scripts (fonts and SheetJS are self-hosted; CSP is 'self').
for (const f of [...htmlFiles, ...walk(join(dist, 'assets')).filter(f => f.endsWith('.css'))]) {
  // Only tags that load something count; <a> links and canonical/hreflang <link>s are fine.
  const ext = readFileSync(f, 'utf8').match(
    /<(?:script|img|iframe|source|audio|video)\b[^>]*\ssrc=["']?(?:https?:)?\/\/[^"'\s>]+|<link\b(?![^>]*rel="(?:canonical|alternate)")[^>]*\shref=["']?(?:https?:)?\/\/[^"'\s>]+|url\(["']?(?:https?:)?\/\/[^)]+\)/g);
  if (ext) problems.push(`${relative(dist, f)}: external resource ${ext[0]}`);
}

if (problems.length) {
  console.error('\nRelease check FAILED, do not deploy:\n' + problems.map(p => '  - ' + p).join('\n') + '\n');
  process.exit(1);
}
console.log('Release check passed.');
