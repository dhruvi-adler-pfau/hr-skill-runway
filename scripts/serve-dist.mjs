// Serves dist/ the way production does: the security headers from dist/_headers (same policy as
// deploy/nginx.conf) and nginx-style routing (try_files $uri $uri/index.html, real 404 pages).
// Used by the e2e tests so they run against the deployable build, CSP included.
// Usage: node scripts/serve-dist.mjs [port]   (BASE_PATH is honoured, as in the build)
import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.argv[2] || 4173);
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
};

if (!existsSync(join(dist, 'index.html'))) {
  console.error('serve-dist: dist/ is missing. Run "npm run build" first.');
  process.exit(1);
}

// Netlify / Cloudflare Pages _headers format: a path pattern line, then indented "Name: value" lines.
const rules = [];
let current = null;
for (const line of readFileSync(join(dist, '_headers'), 'utf8').split(/\r?\n/)) {
  if (!line.trim() || line.trim().startsWith('#')) continue;
  if (!/^\s/.test(line)) { current = { re: patternToRegExp(line.trim()), headers: [] }; rules.push(current); continue; }
  const i = line.indexOf(':');
  if (current && i > 0) current.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
}
function patternToRegExp(p) {
  return new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
}

function fileFor(urlPath) {
  for (const candidate of [urlPath, urlPath.replace(/\/?$/, '/') + 'index.html']) {
    const file = resolve(dist, '.' + candidate);
    if ((file === dist || file.startsWith(dist + sep)) && existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400).end(); return; }
  if (!urlPath.startsWith(base) && urlPath + '/' !== base) { res.writeHead(404).end(); return; }
  const rel = '/' + urlPath.slice(base.length);
  for (const r of rules) if (r.re.test(rel)) for (const [k, v] of r.headers) res.setHeader(k, v);

  let file = fileFor(rel);
  if (!file) {
    res.statusCode = 404;
    file = join(dist, rel.startsWith('/en/') ? 'en/404.html' : '404.html');
  }
  res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
  res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
}).listen(port, () => console.log(`serve-dist: http://localhost:${port}${base}`));
