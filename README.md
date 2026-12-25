<div align="center">
  <img src="public/favicon.svg" alt="TickNav Logo" width="72" height="72" />
  <h1>TickNav</h1>
  <p><strong>An ultra-lightweight, self-hosted bookmark startpage powered by Node 24 SQLite, Hono, and React.</strong></p>
  <p>
    <a href="https://nav.wilf.cn/"><img src="https://img.shields.io/badge/demo-nav.wilf.cn-0284c7.svg" alt="Live Demo" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0284c7.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/node-%3E%3D24.15-339933.svg" alt="Node 24+" />
    <img src="https://img.shields.io/badge/sqlite-built--in-003b57.svg" alt="Built-in SQLite" />
    <img src="https://img.shields.io/badge/memory-~35MB%20RSS-38bdf8.svg" alt="Low Memory" />
  </p>
  <p>
    <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="https://nav.wilf.cn/">Live Demo</a>
  </p>
</div>

---

## Screenshots

<table>
  <tr>
    <td align="center"><strong>Dark Mode (Unlocked)</strong></td>
    <td align="center"><strong>Light Mode (Public View)</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-dark.png" alt="TickNav Desktop Dark Mode" width="460" /></td>
    <td><img src="docs/screenshots/desktop-light.png" alt="TickNav Desktop Light Mode" width="460" /></td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><strong>Preferences &amp; Import/Export</strong></td>
    <td align="center"><strong>Mobile Browse</strong></td>
    <td align="center"><strong>Mobile Edit Mode</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-settings.png" alt="TickNav Preferences and Import/Export" width="400" /></td>
    <td><img src="docs/screenshots/mobile-dark.png" alt="TickNav Mobile Browse View" width="180" /></td>
    <td><img src="docs/screenshots/mobile-edit.png" alt="TickNav Mobile Edit Mode" width="180" /></td>
  </tr>
</table>

---

## Why TickNav?

Most self-hosted dashboards require external databases, heavy runtimes, or cumbersome YAML edits for every link. **TickNav** is built for speed, restraint, and zero-friction self-hosting:

- **~35 MB RAM, Zero External DB**: Uses Node 24's built-in `node:sqlite` (WAL mode) and bundles the entire Hono backend into a single `dist/server.mjs` with zero `node_modules` at runtime.
- **Instant Local-Cache First Paint**: Caches your bookmark snapshot in `localStorage` and refreshes silently in the background — new tabs open instantaneously.
- **Public & Private Dual Mode**: Share curated `{public}` bookmarks with visitors while keeping personal/homelab links locked behind a password-protected HttpOnly session cookie.
- **Zero-Clutter Card Management**: Right-click any bookmark or category to pin, edit, move, or delete. No noisy edit icons cluttering the grid.
- **Automatic Local Favicon Caching**: New site icons are fetched asynchronously into `DATA_DIR/favicons`, with crisp initials SVG fallbacks for LAN/offline endpoints.
- **Keyboard-First Workflow**: Press `/` to filter in milliseconds, `L` to unlock, `N` to add a bookmark, `S` for preferences, and `Esc` to dismiss.
- **Marine Obsidian & Glacier Cyan UI**: Adaptive Dark / Light / System themes, frosted-glass sticky category scrollspy, compact mode, and 2-column mobile grid.
- **100% Configurable via Environment Variables**: Customize site title, subtitles, description, default language, copyright, and footer links without touching source code.
- **Import & Export (HTML / JSON / Markdown)**: Migrate in seconds from Chrome, Edge, Firefox, or Safari bookmark exports with merge deduplication or full replace, and back up anytime to JSON or round-trippable Markdown.
- **Edit Mode & Drag-and-Drop Reordering**: Keep browse view 100% uncluttered, then toggle Edit Mode for touch-friendly mobile controls and native drag-and-drop bookmark sorting (across subgroups and categories).
- **Bilingual UI (`zh-CN` / `en`)**: Zero-dependency localization with automatic browser language detection and instant switching inside Preferences.

---

## Quick Start (Docker)

### Option 1: `docker run`

```bash
docker run -d \
  --name ticknav \
  --restart unless-stopped \
  -p 4322:4322 \
  -e NAV_PASSWORD="your-strong-password" \
  -e SITE_TITLE="TickNav" \
  -v $(pwd)/data:/app/data \
  ghcr.io/wolfit50/ticknav:latest
```

### Option 2: Docker Compose

Download [`docker-compose.yml`](docker-compose.yml) (and optionally copy [`.env.example`](.env.example) to `.env`), then start:

```bash
docker compose up -d
```

Open `http://localhost:4322` in your browser.

> **First-Run Security Note**: If `NAV_PASSWORD` is left empty, TickNav automatically generates a cryptographically random password on first launch, saves it to `DATA_DIR/.generated-password` (mode `0600`), and prints it once in the container logs (`docker logs ticknav`).

---

## Configuration (Environment Variables)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NAV_PASSWORD` | *(auto-generated)* | Password to unlock private bookmarks and online management. |
| `COOKIE_SECRET` | *(auto-generated)* | HMAC-SHA256 signing secret for session cookies. Auto-persisted in `DATA_DIR/.cookie-secret` if unset. |
| `PORT` | `4322` | HTTP listening port. |
| `HOST` | `0.0.0.0` | HTTP bind address. |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Directory for `nav.db`, cached favicons, and generated secrets. |
| `TRUST_PROXY` | `false` | Set to `true` when running behind Nginx / Caddy / Cloudflare to honor `X-Forwarded-*` headers for HTTPS cookies, CSRF host checks, and login rate limiting. |
| `SEED_ON_EMPTY` | `true` | Seed starter categories & bookmarks from `seed/nav/*.md` when the database is empty. Set to `false` for a blank start. |
| `DEFAULT_LOCALE` | `auto` | Default UI language: `auto` (follow browser), `zh-CN`, or `en`. |
| `SITE_TITLE` | `TickNav` | Site brand title shown in header, browser tab, and footer. |
| `SITE_SUBTITLE` | *(localized default)* | Header subtitle shown after unlocking. Falls back to `Fast · Minimal` / `轻量 · 极速`. |
| `SITE_PUBLIC_SUBTITLE` | *(localized default)* | Header subtitle shown to unauthenticated visitors. Falls back to `Public Picks` / `公共精选`. |
| `SITE_DESCRIPTION` | *(localized default)* | Meta description and About modal introduction. |
| `FOOTER_COPYRIGHT` | `© <year> <SITE_TITLE>` | Custom copyright text on the left side of the footer. |
| `FOOTER_COPYRIGHT_URL` | *(empty)* | Optional URL wrapping the footer copyright text. |
| `FOOTER_LINKS` | `GitHub\|https://github.com/wolfit50/ticknav` | Footer links on the right. Accepts `Label\|URL,Label2\|URL2` or JSON `[{"label":"...","href":"..."}]`. Set empty to hide external links. |

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `/` | Focus instant search filter |
| `L` | Open unlock modal (when locked) |
| `N` | Add a new bookmark (when unlocked) |
| `S` | Open display preferences |
| `Esc` | Close active modal/menu or clear search |

---

## Markdown Seeding Format

When initializing an empty database, TickNav reads `seed/nav/*.md` in alphabetical order:

```markdown
---
title: "Development"
icon: "code"
order: 1
---

## Frameworks
- [Hono](https://hono.dev) - Ultrafast web framework {pinned} {public}
- [Vite](https://vite.dev) - Next-generation frontend tooling {public}
- [Internal Console](http://192.168.1.1) - Home router {icon:/icons/router.svg}
```

- `{pinned}` / `{pin}`: Pin to the top quick-access section.
- `{public}` / `{pub}`: Visible to unauthenticated visitors (omitting it keeps the bookmark private).
- `{icon:...}`: Custom icon path (`/icons/...`, `/favicons/...`, or `https://...`).

To re-seed manually in local development:

```bash
npm run seed -- --force
```

---

## Local Development

**Requirements**: Node.js `>= 24.15.0` (for warning-free built-in `node:sqlite`).

```bash
git clone https://github.com/wolfit50/ticknav.git
cd ticknav
npm install
cp .env.example .env
npm run dev
```

- Frontend (Vite HMR): `http://localhost:4321`
- Backend API (Hono): `http://localhost:4322`

### Verification Commands

```bash
npm run typecheck   # TypeScript strict check
npm test            # Zero-dependency Node test suite
npm run build       # Build Vite client + single-file server bundle
npm start           # Run production bundle
```

---

## Architecture & Security

```
ticknav/
├── server/
│   ├── app.ts          # Hono app factory, security headers, CSRF & error handling
│   ├── auth.ts         # Session cookies, secret persistence, IP login rate-limiting
│   ├── config.ts       # Environment variable parser
│   ├── db.ts           # Node 24 built-in SQLite (WAL + foreign keys)
│   ├── favicon.ts      # Local favicon cache & async fetcher
│   ├── import-md.ts    # Markdown seed parser & importer
│   ├── validation.ts   # Strict http(s) URL, icon path & HTML escaping guards
│   └── routes/         # Modular auth, bookmark & category REST routes
├── src/                # React 19 + TypeScript UI (zero UI framework bloat)
├── seed/nav/           # Clean starter Markdown bookmarks
└── tests/              # Integration & security tests using node:test
```

Security highlights:
- Timing-safe password & HMAC cookie signature verification (`crypto.timingSafeEqual`).
- Per-IP login rate limiting (`5` failed attempts / `15` min window, returning `429 Too Many Requests`).
- Strict `http://` / `https://` protocol allowlist on bookmark URLs and footer links.
- Sandboxed `Content-Security-Policy` headers on served `.svg` favicons.
- Non-root Docker runtime (`USER node`) with built-in `HEALTHCHECK`.

---

## Contributing & License

Contributions, bug reports, and feature ideas are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before opening a pull request.

Released under the [MIT License](LICENSE).
