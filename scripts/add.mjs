// Copies an HTML file into content/<category>/ and fills in the library's <meta> tags.
// Usage: npm run add -- <file.html> <category> [--tags a,b,c] [--description "..."] [--slug name] [--date YYYY-MM-DD] [--force]
// Tags already in the file are kept; --tags adds to them. Nothing in the file changes except the <head>.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT, escapeHtml, readMeta, slugify, splitTags } from './lib.mjs';

const args = process.argv.slice(2);
const opts = {};
const pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const key = args[i].slice(2);
    // --force alone, or --force yes|no (what the VS Code task passes).
    const value =
      key === 'force'
        ? /^(yes|no|true|false)$/i.test(args[i + 1] ?? '') ? /^(yes|true)$/i.test(args[++i]) : true
        : args[++i]?.trim();
    // An empty value (a prompt left blank in the VS Code task) means "not given".
    if (value) opts[key] = value;
  } else if (args[i].trim()) pos.push(args[i].trim());
}

// Accepts a plain path, a path pasted with quotes (Explorer's "Copy as path") or a file:/// URL.
const src = pos[0]?.replace(/^["']|["']$/g, '');
const category = pos[1];
if (!src || !category) {
  console.error('Usage: npm run add -- <file.html> <category> [--tags a,b] [--description "..."] [--slug name] [--date YYYY-MM-DD] [--force]');
  process.exit(1);
}
const from = /^file:/i.test(src) ? fileURLToPath(src) : resolve(src);
if (!existsSync(from)) {
  console.error(`Not found: ${from}`);
  process.exit(1);
}

const slug = slugify(opts.slug ?? basename(from));
const dir = join(CONTENT, slugify(category));
const to = join(dir, `${slug}.html`);
if (existsSync(to) && !opts.force) {
  console.error(`${to} already exists. Pass --force (or pick "Replace it" in the VS Code task) to replace it.`);
  process.exit(1);
}

let html = readFileSync(from, 'utf8');
const meta = readMeta(html);
const tags = [...new Set([...splitTags(meta.tags ?? meta.keywords), ...splitTags(opts.tags)])];
const wanted = {
  description: opts.description ?? meta.description,
  tags: tags.join(', ') || undefined,
  date: opts.date ?? meta.date ?? new Date().toISOString().slice(0, 10),
};

// Reversed, because each new tag goes right after </title>: they end up in this order.
for (const [name, value] of Object.entries(wanted).reverse()) {
  if (value == null) continue;
  const tag = `<meta name="${name}" content="${escapeHtml(value)}">`;
  const existing = new RegExp(`<meta\\b[^>]*\\bname\\s*=\\s*["']?${name}["']?[^>]*>`, 'i');
  if (existing.test(html)) html = html.replace(existing, tag);
  else html = insertInHead(html, tag);
}

mkdirSync(dir, { recursive: true });
writeFileSync(to, html);
console.log(`Added ${to}`);
if (!wanted.description) console.log('  Tip: add <meta name="description" content="..."> (or rerun with --description) for the card text.');
if (!tags.length) console.log('  Tip: add tags with --tags a,b,c so it can be filtered.');
console.log('  Images or other files it links to by relative path go in the same folder. Then: npm run build');

function insertInHead(doc, tag) {
  const title = doc.match(/<\/title>/i);
  if (title) return doc.replace(/<\/title>/i, `</title>\n${tag}`);
  if (/<\/head>/i.test(doc)) return doc.replace(/<\/head>/i, `${tag}\n</head>`);
  return tag + '\n' + doc;
}

