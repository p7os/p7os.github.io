# p7os

## p7os | p7 Open Source
### [p7os.github.io](https://p7os.github.io/)
### A Professional Digital Planner, Secure, Private, Saves All Your Notes, Media, and Events Directly on Your Device.
### No Cloud, No Accounts, Just Your Data in Your Hands.
### Ultra Lightweight App (ULP), under 0.85 MB total.
# p7os
**p7os** (`p7 Open Source`) is an open-source, offline-first personal digital planner that stores all your notes, media, and calendar events directly on your device. No cloud, no accounts, no tracking - and under **0.85 MB** total production footprint.

![p7os preview](./public/p7os.jpg)

[![License: MIT](https://img.shields.io/badge/License-MIT-0033ff.svg)](./LICENSE)
[![PWA: Offline-First](https://img.shields.io/badge/PWA-Offline--First-success.svg)](./docs/ARCHITECTURE.md#service-worker--offline-strategy)
[![Footprint: < 0.85 MB](https://img.shields.io/badge/Footprint-%3C%200.85%20MB-5577ff.svg)](./docs/ARCHITECTURE.md#bundle--footprint)

**Live Demo:** [https://p7os.github.io/](https://p7os.github.io/) · **Repository:** [https://github.com/p7os/p7os.github.io](https://github.com/p7os/p7os.github.io) · **Contact:** [ict.pages.dev](https://ict.pages.dev/)

---

## Core Principles

- **100% Private:** All notes, events, and media stay exclusively in your browser's local IndexedDB database. Nothing is ever sent to a server.
- **Offline First:** After the first visit, the service worker precaches the app shell and assets so everything works without an internet connection.
- **No Accounts, No Login:** Open the app and start planning immediately - zero sign-ups, zero telemetry, zero external CDNs.
- **Ultra Lightweight (ULP):** Self-contained React 19 + Tailwind CSS v4 build under 0.85 MB uncompressed (~190 KB gzipped) with zero runtime dependencies beyond React.
- **Free & Open Source:** Licensed under the [MIT License](./LICENSE) for personal and professional use.

## Features

- **Digital Notebooks:** Rich multi-block notes supporting text, photos, live camera snapshots, audio recordings, and video clips stored locally in IndexedDB.
- **Monthly Calendar & Reminders:** Schedule timed events with clickable links and local 1-hour reminders (Web Notifications with in-app toast fallback) while the app is open.
- **Delta Sync & Full Backup:** Transfer incremental JSON updates (`p7os_changes_*.json`, using UUIDs, `lastModified` timestamps, and deletion tombstones) or create complete backups (`p7os_full_backup_*.json`).
- **Global Search:** Instant debounced search across note titles, text blocks, and calendar events.
- **Safe Editing & Sharing:** 8-second Undo on deletions, unsaved-change warnings, mobile Web Share support, and desktop clipboard copy.
- **Light & Dark Themes:** Persistent theme switching using CSS custom properties.

## Install as an App (PWA)

Installing **p7os** adds a standalone shortcut to your home screen or dock:

- **Desktop (Chrome, Edge):** Click the install icon in the address bar.
- **Android (Chrome):** Open the menu (`⋮`) and select **Install app** or **Add to Home Screen**.
- **iPhone & iPad (Safari):** Tap **Share**, then choose **Add to Home Screen**.

## Documentation

- **[Architecture & Sync Protocol](./docs/ARCHITECTURE.md)** - Database schema, delta sync & tombstone conflict resolution, service worker caching, and browser APIs.
- **[User Guide](./docs/USER_GUIDE.md)** - Step-by-step usage, device-to-device syncing, backups, PWA installation, and troubleshooting.
- **[Contributing Guide](./CONTRIBUTING.md)** - Design guardrails, local setup, code conventions, and how to submit changes.
- **[Security Policy](./SECURITY.md)** - Privacy model, local security boundaries, and how to report vulnerabilities.

## Deploy Your Own Copy (No CLI / No Local npm)

You can host your own copy of **p7os** directly on GitHub Pages without installing Git or Node.js locally:

- **Option 1 - Fork (recommended):** Click **Fork** on GitHub, then open **Settings -> Pages -> Source** and select **GitHub Actions**. Because the build uses relative paths (`base: './'`), it works at both root domains and repository subpaths.
- **Option 2 - Browser upload:** Create a new public repository on GitHub and upload the project files using **Add file -> Upload files** (excluding `node_modules` and `dist`). If your browser skips the hidden `.github` folder, create `.github/workflows/deploy.yml` manually via **Add file -> Create new file**, then enable **Settings -> Pages -> Source: GitHub Actions**.

If you publish under your own domain or repository URL, remember to update the `canonical`, `og:url`, and `og:image` tags in `index.html` and upload your preview image as `public/p7os.jpg`. If your repository does not include a `package-lock.json`, make sure `.github/workflows/deploy.yml` runs `npm install` (without `cache: "npm"`) instead of `npm ci`.

## Development & Build

Requires Node.js (v20+ recommended; GitHub Actions builds with Node.js 22).

```bash
npm install
npm run dev      # Start Vite dev server
npm run build    # Output production bundle to dist/
npm run preview  # Preview the production build locally
```

The production output in `dist/` uses relative paths (`base: './'`) and deploys cleanly at both root domains and GitHub Pages subpaths via `.github/workflows/deploy.yml`.

## Creator, Contact & License

Open-source edition created by **Jan Klein** - [ict.pages.dev](https://ict.pages.dev/)

For questions, feedback, or custom app inquiries, please [Contact Us](https://ict.pages.dev/).

Released under the [MIT License](./LICENSE).
