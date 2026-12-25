# Changelog

All notable changes to **TickNav** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.2] - 2026-12-25

### Security & Fixes
- **Streaming Body Limit & CSRF Hardening**: Replaced `Content-Length`-only check with Hono `bodyLimit()` middleware (covering chunked transfer encoding) and extended CSRF host validation to fall back to `Referer` when `Origin` is absent.
- **Private Category & API Route Isolation**: Unauthenticated `/api/nav` requests now only return categories containing at least one public bookmark (preventing private category name leaks); unmatched `/api/*` paths return `404` JSON instead of falling through to the SPA HTML.
- **Auth & Rate-Limit Resilience**: Enforced a hard cap with FIFO eviction on tracked login-attempt IPs, and aligned `clearAuthCookie` attributes (`httpOnly`, `sameSite`, `secure` via `X-Forwarded-Proto`) with `setAuthCookie`.
- **Favicon Hardening & Performance**: Expanded private/reserved host filtering (IPv4 CGNAT/link-local, IPv6 ULA/link-local/IPv4-mapped, `.local`/`.internal`), validated response image MIME types, deduplicated concurrent fetches per host, switched serving reads to async I/O, and added directory indexing for `/api/nav`.
- **Import Safety & SQLite Stability**: Prevented empty Markdown files from wiping existing data in `replace` mode, tracked invalid-link skip stats in Markdown imports, supported `subCategory`-only updates in `PATCH /api/bookmarks/reorder`, enabled `PRAGMA busy_timeout = 5000`, added graceful shutdown drain timeout, and cleared hardcoded default subtitles in `docker-compose.yml`.

### Changed
- **Frontend Modularization**: Refactored monolithic `App.tsx` and `Modals.tsx` into reusable UI primitives (`src/components/ui/Modal.tsx`, `ConfirmDialog.tsx`, `ToastStack.tsx`), dedicated modal components (`src/components/modals/*`), `CategorySection.tsx`, and custom hooks (`useBookmarkReorder.ts`, `useCategoryScrollSpy.ts`).
- **Expanded Server Tests**: Increased automated test coverage to 19 integration & security test cases covering private host filtering, MIME validation, concurrent fetch dedup, chunked body limit, Referer CSRF, empty replace protection, and category/bookmark management.

## [1.1.1] - 2026-12-25

### Added
- **Live Demo Link**: Added live demo link (`https://nav.wilf.cn/`) to both English and Chinese READMEs.
- **Bookmark Icon Editor**: Added an optional Icon URL/path field with a debounced 40×40 live preview and one-click clear button inside the bookmark create/edit modal; clearing a custom icon automatically triggers background favicon fetching if uncached.

### Fixed
- **Category Nav Scroll Positioning & Scrollspy**: Removed duplicate `html { scroll-padding-top }` stacking against `.category-section { scroll-margin-top }`, replaced raw anchor jump with exact dynamic offset scrolling + click-lock to prevent active-pill bounce-back and mid-scroll flicker, and added accurate initial `#category-*` hash positioning on load.

## [1.1.0] - 2026-12-25

### Added
- **Import & Export**: Zero-dependency bookmark transfer supporting browser Netscape HTML (Chrome / Edge / Firefox / Safari), TickNav JSON backups, and round-trippable Markdown with merge deduplication or full replace mode (single SQLite transaction, 5 MB limit).
- **Edit Mode (Mobile & Desktop)**: Toggleable Edit Mode in the header when unlocked, exposing touch-friendly inline buttons for reordering, pinning, editing, and deleting bookmarks and categories without cluttering browse view.
- **Bookmark Reordering**: Native HTML5 drag-and-drop (supporting cross-subgroup and cross-category moves) plus inline up/down arrow buttons backed by `PATCH /api/bookmarks/reorder`.
- **Bilingual i18n (`zh-CN` / `en`)**: Type-safe zero-dependency localization with `auto` browser detection, instant switching inside Preferences, `DEFAULT_LOCALE` env var, and localized backend error code mapping.
- **README Screenshots**: Added desktop dark/light, Preferences/import-export, and mobile browse/edit previews under `docs/screenshots/`.

### Changed
- **Node 24 LTS & Modern Toolchain**: Upgraded runtime requirement to `Node.js >= 24.15.0` (removing `--no-warnings=ExperimentalWarning`), Docker base image to `node:24-alpine`, and updated core dependencies (`hono@5`, `vite@8`, `@vitejs/plugin-react@6`, `esbuild@0.28`, `typescript@7`, `@types/node@24`).
- **Mobile & Toast UX Fixes**: Fixed mobile full-width search input pill cascade order, moved toasts to bottom-right (desktop) / bottom-center (mobile) to avoid header overlap, and added subtle modal scrollbars and accessibility attributes.

## [1.0.0] - 2026-12-25

### Added
- Initial public open-source release of **TickNav**.
- Ultra-lightweight Node 22 built-in `node:sqlite` + Hono + React 19 single-container architecture (~35 MB RSS).
- Full environment-variable customization for site title, subtitles, description, copyright, and footer links.
- Public & private bookmark visibility with HttpOnly HMAC-signed session cookies.
- Auto-generated initial password and persisted Cookie secret when `NAV_PASSWORD` / `COOKIE_SECRET` are unset.
- Built-in IP-based login rate limiting, URL/icon protocol validation, SVG favicon CSP sandboxing, and CSRF origin checks.
- Clean starter Markdown seed dataset and multi-architecture Docker build (`linux/amd64`, `linux/arm64`).
