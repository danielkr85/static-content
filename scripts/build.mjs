// Builds dist/ from content/: copies every file, adds the library button to each document, and writes the
// landing page (index.html), library.json, 404.html and, when baseUrl is set, sitemap.xml.
// Usage: node scripts/build.mjs [--quiet]
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONTENT, DIST, ROOT, escapeHtml as e, loadConfig, mtimeDate, readMeta, splitTags, titleCase } from './lib.mjs';

const quiet = process.argv.includes('--quiet');

export function build({ log = console.log } = {}) {
  const config = loadConfig();
  const warnings = [];
  const docs = [];

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  for (const file of walk(CONTENT)) {
    const rel = relative(CONTENT, file).split(sep).join('/');
    const out = join(DIST, rel);
    mkdirSync(dirname(out), { recursive: true });

    const isDoc = /\.html?$/i.test(rel) && !rel.split('/').some((p) => p.startsWith('_'));
    if (!isDoc) {
      cpSync(file, out);
      continue;
    }

    let html = readFileSync(file, 'utf8');
    const meta = readMeta(html);
    if (/^(true|yes|1)$/i.test(meta.draft ?? '')) {
      log(`  skip  ${rel} (draft)`);
      continue;
    }

    const parts = rel.split('/');
    const folder = parts.length > 1 ? parts[0] : '';
    const category = (meta.category ?? folder) || 'uncategorized';
    const url = '/' + rel.replace(/(^|\/)index\.html?$/i, '$1').replace(/\.html?$/i, '');
    const doc = {
      url,
      file: rel,
      title: meta.title || titleCase(parts.at(-1).replace(/\.html?$/i, '')),
      description: meta.description ?? '',
      category: category.toLowerCase(),
      tags: splitTags(meta.tags ?? meta.keywords),
      date: meta.date ?? meta['article:published_time']?.slice(0, 10) ?? '',
      updated: meta.updated ?? '',
      pinned: /^(true|yes|1)$/i.test(meta.pinned ?? ''),
    };
    if (!meta.title) warnings.push(`${rel}: no <title>`);
    if (!doc.description) warnings.push(`${rel}: no <meta name="description">`);
    if (!doc.date) {
      doc.date = mtimeDate(file);
      warnings.push(`${rel}: no <meta name="date">, using the file date ${doc.date}`);
    }
    if (!doc.tags.length) warnings.push(`${rel}: no <meta name="tags">`);

    if (!/^off$/i.test(meta['library-nav'] ?? '')) html = injectNav(html);
    writeFileSync(out, html);
    docs.push(doc);
  }

  docs.sort((a, b) => b.pinned - a.pinned || (b.updated || b.date).localeCompare(a.updated || a.date) || a.title.localeCompare(b.title));

  const categories = collectCategories(config, docs);
  const tags = collectTags(docs);

  cpSync(join(ROOT, 'src'), join(DIST, '_lib'), { recursive: true });
  writeFileSync(join(DIST, 'index.html'), renderIndex(config, docs, categories, tags));
  writeFileSync(join(DIST, '404.html'), render404(config));
  writeFileSync(join(DIST, 'library.json'), JSON.stringify({ title: config.title, categories, tags, docs }, null, 2));
  if (config.baseUrl) writeFileSync(join(DIST, 'sitemap.xml'), renderSitemap(config.baseUrl, docs));
  // /build-plans/ opens the landing page filtered to that category, unless the folder has its own index.html.
  for (const c of categories) {
    const index = join(DIST, c.id, 'index.html');
    if (existsSync(join(DIST, c.id)) && !existsSync(index)) {
      const to = `/#category=${encodeURIComponent(c.id)}`;
      writeFileSync(index, `<!doctype html><meta charset="utf-8"><title>${e(c.label)}</title><meta http-equiv="refresh" content="0; url=${e(to)}"><a href="${e(to)}">${e(c.label)}</a>\n`);
    }
  }

  for (const w of warnings) log(`  warn  ${w}`);
  log(`Built ${docs.length} document${docs.length === 1 ? '' : 's'} in ${categories.length} categor${categories.length === 1 ? 'y' : 'ies'} → dist/`);
  return { docs, warnings };
}

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else yield p;
  }
}

// A small "← Library" button, in its own shadow DOM so it can't clash with the document's styles.
function injectNav(html) {
  const tag = '<script src="/_lib/nav.js" defer></script>\n';
  const i = html.search(/<\/body>/i);
  return i === -1 ? html + '\n' + tag : html.slice(0, i) + tag + html.slice(i);
}

function collectCategories(config, docs) {
  const known = config.categories ?? {};
  const ids = new Set([...Object.keys(known), ...docs.map((d) => d.category)]);
  return [...ids]
    .map((id) => ({
      id,
      label: known[id]?.label ?? titleCase(id),
      icon: known[id]?.icon ?? '📄',
      order: known[id]?.order ?? 999,
      count: docs.filter((d) => d.category === id).length,
    }))
    .filter((c) => c.count > 0)
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

function collectTags(docs) {
  const counts = new Map();
  for (const d of docs) for (const t of d.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}

const fmtDate = (iso) => {
  const d = new Date(iso + 'T00:00:00Z');
  return isNaN(d) ? iso : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
};

function shell(config, title, body, extraHead = '') {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(config.tagline ?? '')}">
<link rel="icon" href="/_lib/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/_lib/library.css">
<script src="/_lib/theme.js"></script>
${extraHead}</head>
${body}
</html>
`;
}

function renderIndex(config, docs, categories, tags) {
  const catById = Object.fromEntries(categories.map((c) => [c.id, c]));

  const sidebarCats = categories
    .map(
      (c) => `
      <li class="cat" data-cat="${e(c.id)}">
        <div class="cat-row">
          <button class="cat-btn" type="button" data-filter-cat="${e(c.id)}"><span class="ico" aria-hidden="true">${c.icon}</span><span class="lbl">${e(c.label)}</span><span class="count">${c.count}</span></button>
          <button class="cat-toggle" type="button" aria-expanded="true" aria-label="Show or hide ${e(c.label)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button>
        </div>
        <ul class="cat-docs">${docs
          .filter((d) => d.category === c.id)
          .map((d) => `<li><a href="${e(d.url)}" data-doc>${e(d.title)}</a></li>`)
          .join('')}</ul>
      </li>`,
    )
    .join('');

  const tagChips = tags
    .map((t) => `<button class="chip" type="button" data-filter-tag="${e(t.id)}">#${e(t.id)}<span>${t.count}</span></button>`)
    .join('');

  const cards = docs
    .map((d) => {
      const c = catById[d.category];
      const search = [d.title, d.description, c?.label, ...d.tags].join(' ').toLowerCase();
      const when = d.updated && d.updated !== d.date ? `Updated ${fmtDate(d.updated)}` : fmtDate(d.date);
      return `
      <article class="card" data-cat="${e(d.category)}" data-tags="${e(d.tags.join(' '))}" data-search="${e(search)}">
        <div class="card-top"><button class="card-cat" type="button" data-filter-cat="${e(d.category)}">${c.icon} ${e(c.label)}</button>${d.pinned ? '<span class="pin" title="Pinned">★</span>' : ''}<time datetime="${e(d.updated || d.date)}">${e(when)}</time></div>
        <h3><a href="${e(d.url)}">${e(d.title)}</a></h3>
        ${d.description ? `<p>${e(d.description)}</p>` : ''}
        ${d.tags.length ? `<div class="card-tags">${d.tags.map((t) => `<button class="tag" type="button" data-filter-tag="${e(t)}">#${e(t)}</button>`).join('')}</div>` : ''}
      </article>`;
    })
    .join('');

  const body = `<body>
<div class="app">
  <aside class="sidebar" id="sidebar" aria-label="Library">
    <div class="side-head">
      <a class="brand" href="/"><img src="/_lib/favicon.svg" alt="" width="28" height="28"><span>${e(config.title)}</span></a>
      <button class="icon-btn close-side" type="button" aria-label="Close menu"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
    </div>
    <label class="search">
      <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>
      <input id="q" type="search" placeholder="Search" autocomplete="off" aria-label="Search the library">
      <kbd>/</kbd>
    </label>
    <nav class="side-nav">
      <button class="all-btn" type="button" data-filter-all><span class="ico" aria-hidden="true">🗂️</span><span class="lbl">Everything</span><span class="count">${docs.length}</span></button>
      <h2>Categories</h2>
      <ul class="cats">${sidebarCats}
      </ul>
      ${tags.length ? `<h2>Tags</h2><div class="chips">${tagChips}</div>` : ''}
    </nav>
    <div class="side-foot">
      <button class="theme-btn" type="button" id="theme" aria-label="Switch theme"><span data-theme-label>Theme: auto</span></button>
    </div>
  </aside>
  <div class="scrim" hidden></div>

  <main class="main">
    <header class="topbar">
      <button class="icon-btn open-side" type="button" aria-label="Open menu" aria-controls="sidebar"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12"/></svg></button>
      <div>
        <h1 id="view-title">${e(config.title)}</h1>
        <p class="tagline" id="view-sub">${e(config.tagline ?? '')}</p>
      </div>
    </header>
    <div class="active" id="active" hidden></div>
    <section class="grid" id="grid" aria-live="polite">${cards}
    </section>
    <div class="empty" id="empty" hidden>
      <p>Nothing matches.</p>
      <button type="button" data-filter-all>Show everything</button>
    </div>
  </main>
</div>
<script src="/_lib/library.js" defer></script>
</body>`;

  return shell(config, config.title, body);
}

function render404(config) {
  return shell(
    config,
    `Not found · ${config.title}`,
    `<body class="notfound">
<main>
  <p class="big">404</p>
  <h1>That page isn't here</h1>
  <p>It may have moved or been renamed.</p>
  <p><a class="btn" href="/">Back to the library</a></p>
</main>
</body>`,
  );
}

function renderSitemap(baseUrl, docs) {
  const base = baseUrl.replace(/\/$/, '');
  const urls = [`  <url><loc>${e(base)}/</loc></url>`, ...docs.map((d) => `  <url><loc>${e(base + d.url)}</loc><lastmod>${e(d.updated || d.date)}</lastmod></url>`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  build({ log: quiet ? () => {} : console.log });
}
