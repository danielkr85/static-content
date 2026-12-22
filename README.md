# static-content

Build plans, guides, recipes and blog posts, each one a standalone HTML file, with a generated landing page that lists
them by category and tag. Served at a subdomain through [edge](../edge) (`sites/content.caddy`).

```
content/<category>/<name>.html  ──npm run build──►  dist/  ──Docker image (Caddy :8080)──►  edge ──► https://recipes.<domain>
```

No frameworks and no npm packages: the build is one Node script, and the documents are kept exactly as you
wrote them, except for a small "← Library" button added at the end of each.

## Adding a document

1. Drop the file into a category folder, or let the helper copy it and fill in the metadata:
   ```bash
   npm run add -- ../some-project/guide.html guides --tags "electronics, soldering" --description "One or two sentences for the card."
   ```
   That writes `content/guides/guide.html` (`--slug` picks another name, `--date` another date). Files it
   links to by relative path (images, PDFs) go in the same folder, or give the document a folder of its own:
   `content/guides/soldering/index.html` plus its pictures, served at `/guides/soldering/`.
2. Preview: `npm run dev`, then open http://localhost:4321. It rebuilds and reloads as you edit.
3. Commit, push, and deploy (below).

In VS Code, the tasks below do steps 1 and 2 without the command line.

### VS Code tasks

Open this folder in VS Code, then **Ctrl+Shift+P → Tasks: Run Task** (defined in `.vscode/tasks.json`):

| Task | What it does |
|---|---|
| **Library: Add HTML document** | Asks for the file's path, then category, tags, description, URL name and what to do if it already exists. Same as `npm run add`. |
| **Library: Add the open file** | The same for the HTML file open in the editor (open it with File → Open File first). |
| **Library: Preview** | Starts the preview at http://localhost:4321 in its own terminal; leave it running while you add and edit. Stop it with the trash icon on that terminal. |
| **Library: Build** (Ctrl+Shift+B) | Builds `dist/` once. Missing titles, descriptions, tags and dates appear in the **Problems** panel. |

Answering the prompts:

- **Path**: paste it any way you like: `C:\Users\…\guide.html`, with quotes from Explorer's *Copy as path*,
  or a `file:///` link from the browser.
- **Tags, description, URL name**: press Enter to leave one blank and keep what the file already has (tags
  you type are added to the file's own). A blank URL name uses the file name: `Desk Guide.html` → `desk-guide`.
- **Category**: the list is in `.vscode/tasks.json` under `inputs` → `category`. For a new category, add it
  there and give it a label in `site.config.json`.
- Press **Esc** at any prompt to cancel; nothing is written until the last answer.

For a task you run often, bind a key: Ctrl+Shift+P → *Preferences: Open Keyboard Shortcuts (JSON)* and add
`{ "key": "ctrl+alt+n", "command": "workbench.action.tasks.runTask", "args": "Library: Add HTML document" }`.

### Metadata

Read from the document's `<head>`; only `<title>` is really needed. The build warns about the rest.

```html
<title>Corner Desk Build</title>
<meta name="description" content="Shown on the card and in search results.">
<meta name="tags" content="woodworking, furniture, desk">   <!-- or keywords -->
<meta name="date" content="2026-11-22">                      <!-- else the file's date -->
<meta name="updated" content="2026-12-12">                   <!-- optional: sorts by this, card says "Updated" -->
<meta name="category" content="guides">                      <!-- optional: overrides the folder -->
<meta name="pinned" content="true">                          <!-- optional: stays at the top -->
<meta name="draft" content="true">                           <!-- optional: left out of the build entirely -->
<meta name="library-nav" content="off">                      <!-- optional: no "← Library" button -->
```

### Categories and tags

- **Category = folder**, one per document: the main shelves in the sidebar (Build plans, Guides, Blog). A new
  folder shows up by itself. Give it a label, icon and position in `site.config.json`.
- **Tags** cut across categories (`woodworking` can be a build plan, a guide and a post). Click tags to narrow
  the list; several tags must all match. Keep them lowercase and reuse existing ones: `npm run build` lists them
  in `dist/library.json`.
- Filtered views have their own links: `/#category=guides`, `/#tag=woodworking&tag=desk`, `/#q=plywood`.
  `/guides/` sends you to the filtered landing page.

Files and folders starting with `_` are copied but never listed (shared images, partials, experiments).

## Layout

```
content/            your documents, one folder per category; everything here is copied to dist/
site.config.json    site title, tagline, category labels/icons/order, baseUrl (set it to get a sitemap.xml)
src/                the landing page's CSS and JS, the "← Library" button (nav.js), favicon → dist/_lib/
scripts/build.mjs   content/ → dist/: copies, adds the button, writes index.html, 404.html, library.json
scripts/dev.mjs     local preview with rebuild and reload
scripts/add.mjs     copies a file into content/ and fills in its <meta> tags
.vscode/tasks.json  VS Code tasks: add a document, preview, build
Dockerfile          builds dist/ in a Node stage, serves it with Caddy
Caddyfile           that Caddy: clean URLs, 404 page, CSP and cache headers
compose.yaml        joins edge's network as content-web, publishes no ports
```

## Deploying

One time, on the server:

1. **DNS**: an `A` (or `CNAME`) record for `recipes.<domain>`; add it to `DDNS_DOMAINS` if you use ddns.
2. **edge**: `sites/content.caddy` is already there. Add `CONTENT_DOMAIN=recipes.<domain>` to `~/edge/.env`, then
   `cd ~/edge && git pull && docker compose up -d`.
3. **This site**: `cd ~ && git clone <this repo> static-content && cd static-content && docker compose up -d --build`.

Every update afterwards:

```bash
cd ~/static-content && git pull && docker compose up -d --build
```

Pages are sent with `Cache-Control: no-cache`, so visitors see the new version right away.

## Notes

- **Same origin**: every document shares one origin, so they share `localStorage`. Use distinct keys
  (the desk guide's checklist state already does).
- **Security headers**: documents may use inline scripts and styles, so their CSP only blocks plugins, `<base>`
  hijacking and framing by other sites. The landing page gets a strict `default-src 'self'` policy. Don't put
  anything here you wouldn't want public: there is no sign-in.
- **Dark mode**: the landing page follows the system setting; the button in the sidebar cycles auto, light, dark.
