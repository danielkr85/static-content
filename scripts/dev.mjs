// Local preview: builds, serves dist/ at http://localhost:4321 with the same clean URLs as Caddy,
// rebuilds when content/, src/ or site.config.json change, and reloads open pages.
// Usage: npm run dev [-- --port 4321]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, watch } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { build } from './build.mjs';
import { DIST, ROOT } from './lib.mjs';

const portArg = process.argv.indexOf('--port');
const port = Number(portArg !== -1 ? process.argv[portArg + 1] : process.env.PORT ?? 4321);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.stl': 'model/stl',
};
const reloadSnippet = `<script>new EventSource('/__reload').onmessage=()=>location.reload()</script>`;
const clients = new Set();

build();

// Same order as the Caddyfile's try_files: the path, then path.html, then path/index.html.
function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  if (clean.startsWith('..')) return null;
  for (const c of [clean, clean + '.html', join(clean, 'index.html')]) {
    const p = join(DIST, c);
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__reload') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(': hi\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  // Like Caddy: a folder needs its trailing slash, or relative links inside its index.html break.
  const dir = join(DIST, decodeURIComponent(url.pathname));
  if (!url.pathname.endsWith('/') && dir.startsWith(DIST) && existsSync(dir) && statSync(dir).isDirectory()) {
    res.writeHead(301, { location: url.pathname + '/' + url.search });
    return res.end();
  }
  const file = resolveFile(url.pathname);
  const status = file ? 200 : 404;
  const path = file ?? join(DIST, '404.html');
  let body = readFileSync(path);
  const type = types[extname(path).toLowerCase()] ?? 'application/octet-stream';
  if (type.startsWith('text/html')) body = body.toString().replace(/<\/body>/i, reloadSnippet + '</body>');
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}).listen(port, () => console.log(`\nPreview: http://localhost:${port}  (Ctrl+C to stop)\n`));

let timer;
const rebuild = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      build();
      for (const c of clients) c.write('data: reload\n\n');
    } catch (err) {
      console.error('Build failed:', err.message);
    }
  }, 150);
};
for (const p of ['content', 'src']) if (existsSync(join(ROOT, p))) watch(join(ROOT, p), { recursive: true }, rebuild);
watch(join(ROOT, 'site.config.json'), rebuild);
