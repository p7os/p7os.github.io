# p7os

## p7os | p7 Open Source
### [p7os.github.io](https://p7os.github.io/)
### A Professional Digital Planner, Secure, Private, Saves All Your Notes, Media, and Events Directly on Your Device.
### No Cloud, No Accounts, Just Your Data in Your Hands.
### Ultra Lightweight App (ULP), under 0.85 MB total.
### For Questions or Feedback please [Contact Us](https://ict.pages.dev/)

An open-source, fast, 100% offline-first personal digital planner built with React 19, TypeScript, Vite, Tailwind CSS v4, and IndexedDB. No backend, no accounts, and under 0.85 MB total production footprint.

**Live Demo: [https://p7os.github.io](https://p7os.github.io/)**

**Repository: [(https://github.com/p7os/p7os.github.io](https://github.com/p7os/p7os.github.io)**

## Features

- **Digital Notebooks:** Rich multi-block notes supporting text, photos, live camera snapshots, audio, and video stored locally in IndexedDB.
- **Monthly Calendar:** Schedule timed events with clickable links and local 1-hour reminders while the app is open.
- **Delta Sync & Full Backup:** Transfer incremental JSON updates (`p7os_changes_*.json`, with deletion tombstones and UUID identifiers) or create full backups (`p7os_full_backup_*.json`).
- **Offline First PWA:** Precaches the app shell and production asset bundles on first visit and installs cleanly on desktop, Android, iPhone, and iPad.
- **Safe Editing & Sharing:** 8-second Undo on deletions, unsaved-change warnings, mobile file sharing, and desktop clipboard copy.

## Creator & License

Open-source edition created by Jan Klein [https://p7os.github.io](https://p7os.github.io/).

Released under the [MIT License](./LICENSE).
