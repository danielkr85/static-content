// Shared helpers for build.mjs, add.mjs and dev.mjs. Node built-ins only.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const CONTENT = join(ROOT, 'content');
export const DIST = join(ROOT, 'dist');

export function loadConfig() {
  return JSON.parse(readFileSync(join(ROOT, 'site.config.json'), 'utf8'));
}

const decode = (s) =>
  s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The <head> of a document (or its first 64 KB if it has no </head>). */
export function headOf(html) {
  const end = html.search(/<\/head>/i);
  return end === -1 ? html.slice(0, 65536) : html.slice(0, end);
}

/** All <meta name=… content=…> pairs in the head, attribute order and quoting ignored. */
export function readMeta(html) {
  const head = headOf(html);
  const meta = {};
  for (const tag of head.match(/<meta\b[^>]*>/gi) ?? []) {
    const attr = (n) => tag.match(new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
    const name = attr('name') ?? attr('property');
    const content = attr('content');
    if (name && content) meta[(name[1] ?? name[2] ?? name[3]).toLowerCase()] = decode(content[1] ?? content[2] ?? content[3]);
  }
  const title = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (title) meta.title = decode(title[1].trim());
  return meta;
}

export const splitTags = (s) =>
  (s ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

export const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/\.html?$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const titleCase = (slug) => slug.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export const mtimeDate = (file) => statSync(file).mtime.toISOString().slice(0, 10);
