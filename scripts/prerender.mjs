// Writes one static HTML file per page and language into dist/ (after both vite builds).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const { render, allPages } = await import(pathToFileURL(join(root, 'dist-ssr/entry-server.js')).href);
const template = readFileSync(join(dist, 'index.html'), 'utf8');
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');

const fill = (page, lang) => {
  const { html, head } = render(page, lang);
  return template.replaceAll('__SR_LANG__', lang).replace('__SR_PAGE__', page).replace('<!--sr-head-->', head).replace('<!--sr-app-->', html);
};

const write = (rel, content) => {
  const file = join(dist, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
  console.log('prerender: ' + rel);
};

for (const [page, lang, out] of allPages()) write(out, fill(page, lang));
write('404.html', fill('notFound', 'de'));
write('en/404.html', fill('notFound', 'en'));

// Start address: German by default, or the language the visitor chose before (redirect.js).
write('index.html', `<!doctype html>
<html lang="de" translate="no">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wings49 HR Skill Runway</title>
<meta name="robots" content="noindex">
<script src="${base}redirect.js"></script>
<noscript><meta http-equiv="refresh" content="0; url=${base}de/"></noscript>
</head>
<body><p><a href="${base}de/">Wings49 HR Skill Runway (Deutsch)</a> · <a href="${base}en/">English</a></p></body>
</html>
`);

const siteUrl = (process.env.VITE_SITE_URL || 'https://www.wings49.com').replace(/\/$/, '');
const pages = allPages().map(([, , out]) => out.replace(/index\.html$/, ''));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${siteUrl}${base}${p}</loc></url>`).join('\n')}
</urlset>
`);
// Crawlers only read robots.txt at the host root; under a sub-path, add the Sitemap line to the main site's robots.txt.
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${siteUrl}${base}sitemap.xml\n`);
rmSync(join(root, 'dist-ssr'), { recursive: true, force: true });
