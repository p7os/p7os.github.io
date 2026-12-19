# User Guide

Welcome to **p7os** - a private, offline-first personal planner that keeps all your notes, media, and calendar events directly on your device.

## Getting Started

1. Open [https://p7os.github.io/](https://p7os.github.io/) (or your self-hosted instance).
2. Wait a moment on your first visit so the app can cache itself for offline use.
3. No sign-up or login is required - your local workspace is ready right away.

The top navigation bar gives you quick access to:

- **Events** - Monthly calendar and timed appointments
- **Notes** - Notebooks and rich multi-block notes
- **Sync** - Delta Sync and Full Backup / Restore
- **About** - Built-in manual and technical overview
- **Search** - Instant search across note titles, text blocks, and events
- **Theme Toggle** - Switch between Dark and Light mode

---

## Managing Notebooks & Notes

1. Go to **Notes** and create notebooks to organize topics (e.g., *Work*, *Personal*, *Projects*).
2. Open a notebook to create notes. Each note supports multiple blocks in sequence:
   - **Text blocks** (URLs automatically become clickable links)
   - **Images** (upload from device or take a live camera snapshot)
   - **Audio recordings** (recorded directly in the browser)
   - **Video clips** (recorded directly in the browser)
3. **Editing safety:** Leaving a note with unsaved edits prompts a warning before discarding changes.
4. **Undo deletions:** Deleting a notebook, note, block, or event shows an **Undo** toast so you can restore it within seconds.
5. **Sharing & copying:** Share notes (including attached media) through your mobile device's share sheet, or copy note text directly to your clipboard on desktop.

> **Tip:** Media files are stored directly inside your browser's IndexedDB database. Keep recordings reasonably sized so backups and device transfers stay fast.

---

## Using the Calendar & Reminders

1. Open **Events** to view the monthly calendar.
2. Click any day to add, edit, or delete timed events. Use the **Today** button to jump back to the current month.
3. Links pasted into event titles become clickable.
4. **1-hour reminders:** While **p7os** is open, it checks upcoming events every minute and notifies you 1 hour before start time.
   - If browser notifications are allowed, you receive a native system notification.
   - Otherwise, an in-app toast reminder appears.

> **Note:** Because **p7os** runs completely locally without a background push server, reminders trigger while the app is open (or when you return to its tab/window).

---

## Syncing Between Devices (Delta Sync)

**Delta Sync** lets you move only what changed since your last export - fast and ideal for everyday updates between desktop and phone.

1. On **Device A**, open **Sync** and click **Export Changes**.
   - This downloads a file named `p7os_changes_YYYY-MM-DD.json`.
   - It contains items created, modified, or deleted since your last export.
2. Transfer the file to **Device B** using AirDrop (Apple), Quick Share (Android), USB cable, or a local network share.
3. On **Device B**, open **Sync**, click **Import & Merge Changes**, select the file, and confirm.
   - Newer entries update older ones automatically.
   - Deletions propagate safely without bringing old items back.
   - The app reloads automatically once the merge finishes.

---

## Full Backup & Restore

Use **Full Backup** regularly for long-term archives or when moving to a brand-new device.

- **Create Full Backup:** Downloads `p7os_full_backup_YYYY-MM-DD.json` containing all active notebooks, notes, media, and events. Store this file somewhere safe (e.g., an external drive or your preferred encrypted archive).
- **Restore from Backup:** Overwrites **all** current local data with the selected backup file. Use with caution - a confirmation dialog appears before anything is erased.

> **Important:** Because **p7os** has no cloud server, clearing your browser's site data or uninstalling your browser without a backup will permanently erase your local records.

---

## Installing p7os as a Standalone App (PWA)

- **Desktop (Chrome, Edge):** Click the install icon in the right side of the address bar.
- **Android (Chrome):** Tap the three-dot menu (`⋮`) → **Install app** or **Add to Home Screen**.
- **iPhone & iPad (Safari):** Tap the **Share** button → scroll down → **Add to Home Screen**.

When a new version is published, **p7os** shows an update toast with a **Refresh** button.

---

## Troubleshooting

### "Storage Access Blocked" on startup
Private / Incognito browsing modes in strict browsers disable or restrict IndexedDB. Switch to a standard browser window to use **p7os**.

### Camera or microphone doesn't work
Check your browser's site permissions for the page and confirm camera/microphone access is allowed. Live capture APIs also require HTTPS (or `localhost`).

### Exported JSON shows "No new changes to export"
Everything since your last `lastExportTimestamp` is already exported. If you want a complete copy of all current data, use **Create Full Backup**.
