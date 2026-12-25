# Changelog

All notable changes to **TickNav** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-25

### Added
- Initial public open-source release of **TickNav**.
- Ultra-lightweight Node 22 built-in `node:sqlite` + Hono + React 19 single-container architecture (~35 MB RSS).
- Full environment-variable customization for site title, subtitles, description, copyright, and footer links.
- Public & private bookmark visibility with HttpOnly HMAC-signed session cookies.
- Auto-generated initial password and persisted Cookie secret when `NAV_PASSWORD` / `COOKIE_SECRET` are unset.
- Built-in IP-based login rate limiting, URL/icon protocol validation, SVG favicon CSP sandboxing, and CSRF origin checks.
- Clean starter Markdown seed dataset and multi-architecture Docker build (`linux/amd64`, `linux/arm64`).
