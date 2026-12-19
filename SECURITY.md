# Security & Privacy Policy

**p7os** is designed around a **zero-collection, local-only architecture**. There is no central server, user database, login system, analytics script, or third-party CDN.

## Security Model & Boundaries

- **Local Storage:** All notebooks, notes, media, and calendar events are stored solely in your browser's IndexedDB (`DigitalPlannerDB`).
- **Device Security:** Because data lives on your device, confidentiality depends on your operating system, disk encryption, browser profile isolation, and device passcode/biometrics.
- **Unencrypted JSON Exports:** Exported Delta Sync (`p7os_changes_*.json`) and Full Backup (`p7os_full_backup_*.json`) files are plain JSON. Store and transfer them using trusted channels (e.g., AirDrop, Quick Share, local cable, or encrypted storage).
- **Import Validation:** Incoming JSON files are validated structurally in `services/db.ts` (`validateSyncData`) before any database writes occur.
- **Static Host Headers:** `public/_headers` includes recommended headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(self), microphone=(self)`). Note that GitHub Pages does not process `_headers` directly; self-hosters using Netlify, Cloudflare Pages, or custom servers benefit from these rules automatically.
- **Content Safety:** Avoid introducing unsafe raw HTML rendering (`dangerouslySetInnerHTML`) or unvalidated external URL execution when contributing.

## Supported Versions

Only the latest release on the `main` branch (deployed at [https://p7os.github.io/](https://p7os.github.io/)) receives security fixes.

## Reporting a Vulnerability

If you discover a security or privacy issue in **p7os**, please report it responsibly **before** disclosing it publicly:

- Contact the maintainer directly via [ict.pages.dev](https://ict.pages.dev/)
- Or open a private security advisory in the GitHub repository (**Security → Advisories → Report a vulnerability**), if enabled.

Please include:
1. A clear description of the vulnerability and its potential impact.
2. Steps or a proof of concept to reproduce the issue.
3. Affected browser/OS versions.

Thank you for helping keep **p7os** safe and private.
