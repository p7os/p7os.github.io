# Contributing to p7os

Thank you for your interest in contributing to **p7os**! Whether you want to report a bug, refine documentation, or build a new feature, contributions are welcome.

## Core Guardrails

Before proposing a feature or opening a pull request, please keep these non-negotiable project principles in mind:

1. **100% Local & Private:** No backend servers, accounts, cloud sync services, analytics, telemetry, or tracking scripts.
2. **Zero External CDNs:** Do not load external scripts, stylesheets, or web fonts at runtime. Everything must be bundled locally.
3. **Offline First:** Every feature must work without an internet connection after the first visit.
4. **Ultra Lightweight Footprint:** Keep the production bundle under **0.85 MB uncompressed** whenever possible. Avoid adding heavy npm dependencies when native Web APIs can do the job cleanly.
5. **Backwards-Compatible Data Format:** Any change to `types.ts` or `services/db.ts` must preserve compatibility with existing IndexedDB data and existing `p7os_changes_*.json` / `p7os_full_backup_*.json` files (or include a safe schema migration + validator update).

## Local Development Setup

**Prerequisites:** Node.js v20+ (CI builds on Node.js 22) and npm.

```bash
# 1. Fork and clone the repository
git clone https://github.com/<your-username>/p7os.github.io.git
cd p7os.github.io

# 2. Install dependencies
npm install

# 3. Start the dev server (runs on http://localhost:3000)
npm run dev
```

### Verification Commands

Before opening a pull request, run:

```bash
npx tsc --noEmit   # Type-check TypeScript
npm run build      # Verify production Vite build in dist/
npm run preview    # Optional: test the production build & service worker locally
```

## Making Changes

1. **Open an issue first** for larger features or architectural changes so we can agree on scope and keep the app lean.
2. **Create a focused branch** from `main` (e.g., `fix/calendar-reminder-edge-case` or `feat/note-export-markdown`).
3. **Keep PRs minimal and focused:** Do not refactor unrelated working code or change branding/links (`p7os`, `p7os.github.io`, `ict.pages.dev`) unless asked.
4. **Service Worker updates:** Only bump `CACHE_NAME` in `public/sw.js` when modifying files in `public/` or precaching logic (Vite automatically hashes JS/CSS assets under `assets/`).
5. **Sync & Backup changes:** If you modify entity fields, update:
   - `types.ts`
   - Validation rules in `validateSyncData()` (`services/db.ts`)
   - [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)

## Areas Open for Contribution

If you're looking for a good place to start:

- **Accessibility & keyboard navigation:** ARIA labels, focus management in modals, keyboard shortcuts.
- **Export options:** Exporting individual notes as Markdown or printable views without adding large libraries.
- **Delta Sync UX:** Conflict preview, import summary counts (added / updated / deleted), or optional compression.
- **Calendar enhancements:** Recurring events, event descriptions, or ICS export.
- **Automated tests:** Lightweight unit tests for `services/db.ts` validation, tombstone handling, and merge logic.
- **Documentation & translations:** Clarifying guides or improving onboarding.

## Reporting Bugs

When filing an issue, please include:

- Browser and OS (e.g., Chrome 131 on Windows, Safari on iOS)
- Whether you were using the installed PWA or a regular browser tab
- Steps to reproduce and any console errors

## License

By contributing to **p7os**, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
