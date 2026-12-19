# Architecture & Technical Specification

This document describes how **p7os** is structured internally, how local storage and delta sync work, and how offline caching is handled. It is intended for developers looking to inspect, fork, or contribute to the codebase.

## Overview

**p7os** is a 100% client-side, single-page application (SPA) built with:

- **UI:** React 19 + TypeScript (`~5.8`)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) + CSS custom properties for Light & Dark themes
- **Build tool:** Vite 6 (`base: './'` for root and subpath hosting)
- **Persistence:** Native browser IndexedDB API (`DigitalPlannerDB`) + `localStorage` for UI preferences and sync watermarks
- **Offline layer:** Custom vanilla Service Worker (`public/sw.js`) + Web App Manifest (`public/manifest.json`)
- **External runtime dependencies:** None (only `react` and `react-dom` are bundled; zero external CDN scripts, fonts, or analytics)

## Project Structure

```text
.
├── App.tsx                  # App shell, navigation, debounced search, theme, 1h reminder loop
├── index.tsx                # React mount entry point
├── index.html               # Meta tags, Open Graph, Twitter cards, JSON-LD, SW registration
├── index.css                # Tailwind v4 entry, CSS theme tokens, keyframe animations
├── types.ts                 # Shared TypeScript interfaces (Notebook, Note, NoteBlock, CalendarEvent)
├── vite.config.ts           # Vite config (relative base './', @ alias, port 3000)
├── services/
│   └── db.ts                # IndexedDB init, CRUD, tombstones, validation, delta sync & backup logic
├── components/
│   ├── EventsView.tsx       # Monthly calendar, day modal, event CRUD & undo
│   ├── NotesView.tsx        # Notebook list & note list management
│   ├── NoteEditor.tsx       # Multi-block note editor (text, image, camera, audio, video)
│   ├── DataSyncView.tsx     # Delta sync export/import & full backup/restore UI
│   ├── AboutView.tsx        # In-app manual, privacy & architecture summary
│   ├── Search.tsx           # Global search results overlay
│   ├── InstallPrompt.tsx    # PWA install banner (beforeinstallprompt + iOS/iPadOS detection)
│   ├── Modal.tsx            # Reusable modal dialog
│   ├── Toast.tsx            # Toast notification provider (incl. undo actions)
│   ├── Shared.tsx           # Shared UI helpers (e.g., auto-linking text)
│   └── icons.tsx            # Inline SVG icon components
├── public/
│   ├── manifest.json        # Web App Manifest
│   ├── sw.js                # Offline-first Service Worker
│   ├── _headers             # Cache & security header hints for static hosts
│   ├── p7os.jpg             # Open Graph / social preview image
│   └── pwa-*.png / apple-touch-icon.png
└── .github/workflows/
    └── deploy.yml           # GitHub Pages CI/CD build & deploy
```

## Data Model (`types.ts`)

All primary records share an `EntityId` (`string | number`), a `lastModified` millisecond epoch timestamp, and an optional `deleted` tombstone flag.

```ts
export type EntityId = number | string;

export type NoteBlockType = 'text' | 'image' | 'audio' | 'video';

export interface NoteBlock {
  id: string;
  type: NoteBlockType;
  content: string; // Plain text for 'text'; base64 data URL for media blocks
}

export interface Note {
  id: EntityId;
  notebookId: EntityId;
  title: string;
  content: NoteBlock[];
  timestamp: number;
  order: number;
  lastModified: number;
  deleted?: boolean;
}

export interface Notebook {
  id: EntityId;
  name: string;
  lastModified: number;
  deleted?: boolean;
}

export interface CalendarEvent {
  id: EntityId;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm (or empty string)
  title: string;
  notified: boolean;
  lastModified: number;
  deleted?: boolean;
}
```

## Local Database (`services/db.ts`)

**Database name:** `DigitalPlannerDB` · **Schema version:** `1`

| Object Store | Key Path | Indexes | Notes |
| --- | --- | --- | --- |
| `notebooks` | `id` (`autoIncrement: true`) | — | Soft-deleted with `deleted: true` |
| `notes` | `id` (`autoIncrement: true`) | `notebookId` (non-unique) | Ordered by `order` ascending |
| `events` | `id` (`autoIncrement: true`) | `date` (non-unique) | Filtered by `YYYY-MM-DD` |

### Key Implementation Details

- **UUID generation (`generateId`):** New records receive UUID v4 strings via `crypto.randomUUID()` (with fallbacks to `crypto.getRandomValues()` and a timestamp/random string). This avoids ID collisions when syncing data created offline on multiple devices.
- **Persistent storage:** On successful initialization, `navigator.storage.persist()` is called (best effort) to reduce the risk of browsers evicting IndexedDB data under storage pressure.
- **Soft-delete tombstones:** Deleting a notebook, note, or event does **not** remove its record from IndexedDB. Instead:
  - `deleted` is set to `true`
  - `lastModified` is updated to `Date.now()`
  - Payloads are stripped (`title: ''`, `content: []` on notes; `title: ''` on events) to reclaim space while keeping the tombstone lightweight.
  - Deleting a notebook cascades tombstones to all notes belonging to that `notebookId` within a single transaction.
- **Undo support:** Restore helpers (`restoreNotebook`, `restoreNote`, `restoreEvent`) put the cached entity back with `deleted: false` and a fresh `lastModified` timestamp.
- **Private Mode / blocked storage:** `initDB()` rejects cleanly with a user-facing error message if `window.indexedDB` is unavailable or fails to open; `App.tsx` renders a recovery screen instead of crashing.

### `localStorage` Keys

| Key | Purpose |
| --- | --- |
| `theme` | `'light'` or `'dark'` (defaults to `'dark'`) |
| `lastExportTimestamp` | Epoch ms watermark for the last Delta Sync export |
| `lastFullBackupTimestamp` | Epoch ms timestamp for the last Full Backup export |

## Delta Sync & Backup Protocol

Exports are plain, human-readable JSON objects matching:

```json
{
  "notebooks": [],
  "notes": [],
  "events": []
}
```

### Validation (`validateSyncData`)

Before any import or restore touches IndexedDB, the parsed JSON is strictly validated:

- Root value must be a plain object with `notebooks`, `notes`, and `events` arrays.
- Every item must have a valid `id` (non-negative finite number or non-empty string) and numeric `lastModified` timestamp.
- Every `NoteBlock` must have a string `id`, a valid `type` (`text`, `image`, `audio`, `video`), and string `content`.
- Every `CalendarEvent` must match `YYYY-MM-DD` for `date` and `""` or `H:mm` / `HH:mm` for `time`.

### Full Backup vs. Delta Sync

| Mode | Filename | Deleted records (tombstones) | Import behavior |
| --- | --- | --- | --- |
| **Delta Sync** | `p7os_changes_YYYY-MM-DD.json` | **Included** (all items with `lastModified > since`, or all records when `since <= 0`) | Merges per record using last-write-wins (`item.lastModified > existing.lastModified`) |
| **Full Backup** | `p7os_full_backup_YYYY-MM-DD.json` | **Excluded** (also omits notes inside deleted notebooks) | Clears all 3 stores and writes only non-deleted items |

### Conflict Resolution & Resurrection Safety

During `importAndMergeChanges`:

1. If an incoming record ID does **not** exist locally, it is inserted — **even if `deleted: true`**. Keeping unknown tombstones prevents an older copy of a record arriving later from resurrecting a deleted entry.
2. If an incoming record ID **does** exist locally, it overwrites the local record only when `item.lastModified > existingItem.lastModified`.
3. Note: Because media blocks are embedded as data URLs, conflict resolution operates at the **note** level (not per block).

## Reminder Loop (`App.tsx`)

While the app is open, `runReminderCheck` runs:

- Immediately after IndexedDB initializes
- Every 60 seconds via `setInterval`
- On `visibilitychange` (when becoming visible) and `window` `focus`
- Whenever events change (`eventsVersion`)

For any event where `!event.notified`, `date`, and `time` form a valid local timestamp and `now` falls within `[eventTime - 60 min, eventTime)`, it triggers a Web Notification (if `Notification.permission === 'granted'`) or falls back to an in-app toast, then marks `notified: true` in IndexedDB.

## Service Worker & Offline Strategy (`public/sw.js`)

- **Cache name:** `p7os-cache-v1` (bump this when changing precaching rules or static assets outside Vite's hashed `assets/`).
- **Install precaching:** Reads `./index.html`, parses references to `./assets/...`, and caches the shell (`./`, `./index.html`, `./manifest.json`, icons) plus all hashed production bundles.
- **Activation cleanup:** Deletes all caches whose name does not match `CACHE_NAME` and calls `self.clients.claim()`.
- **Bypass list:** Never intercepts non-GET requests, cross-origin URLs, `sw.js`, Vite dev paths (`/@`, `/node_modules/`), `.ts`/`.tsx` files, or URLs with query strings.
- **Fetch strategies:**
  - **Navigation (`mode === 'navigate'`):** Network-first, updating cache on HTTP 200; falls back to cached request or cached `./index.html` offline.
  - **Hashed bundles (`assets/*`):** Cache-first for instant offline startup.
  - **Everything else (e.g., manifest, icons):** Network-first with cache fallback.
- **Dev safety:** `index.html` detects Vite's `/@vite/client` script in development and unregisters any active service workers / caches automatically.

## Browser APIs Used

- **IndexedDB** (`window.indexedDB`) & **StorageManager** (`navigator.storage.persist()`)
- **Web Crypto** (`crypto.randomUUID`, `crypto.getRandomValues`)
- **MediaDevices** & **MediaRecorder** (audio & video capture)
- **HTML5 Canvas** (live camera snapshots)
- **Web Share API** & **Clipboard API** (sharing notes & media)
- **Web Notifications API** (with toast fallback)
- **FileReader** & **Blob** (JSON export/import)
- **Service Worker** & **BeforeInstallPromptEvent**

## Bundle & Footprint

Total production build footprint is roughly **~845 KB (0.83 MB) uncompressed** (~190 KB gzipped), including React 19, Tailwind CSS v4, application code, service worker, manifest, and PNG icons. Please keep this footprint budget in mind when proposing new dependencies (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
