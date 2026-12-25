# Contributing to TickNav

Thank you for your interest in contributing to **TickNav**!

## Development Setup

1. Ensure you have **Node.js >= 22.13.0** installed.
2. Fork the repository and clone your fork locally.
3. Install dependencies and start the dev servers:

```bash
npm install
cp .env.example .env
npm run dev
```

## Guidelines

- Keep the codebase minimal, dependency-light, and fast (avoid adding heavy libraries when standard Web APIs or Node 22 built-ins suffice).
- Use UTF-8 (without BOM) for all source files.
- Follow TypeScript strict mode (`npm run typecheck` must pass cleanly).
- Add or update tests in `tests/` when changing backend logic, authentication, or validation rules.
- Verify everything passes before opening a Pull Request:

```bash
npm run typecheck
npm test
npm run build
```

## Commit Messages

We recommend following [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` new feature
- `fix:` bug fix
- `docs:` documentation updates
- `refactor:` code refactoring without behavior change
- `style:` UI/CSS polish
- `test:` test additions or updates
- `chore:` tooling, CI, or dependency updates
