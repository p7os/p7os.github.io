import React from 'react';

export const AboutView: React.FC = () => {
  const principles = [
    { title: "100% Private", text: "All your data, notes, events, and media is stored exclusively on your device. Nothing is ever sent to a server." },
    { title: "Offline First", text: "After your first visit, the app is saved to your device and works without an internet connection. All your data and features are always available offline." },
    { title: "No Accounts, No Login", text: "This app works without accounts or sign-ups. Just open it and start planning. Your data belongs only to you." },
    { title: "Free Forever", text: "This is a completely free tool for personal and professional use." },
    { title: "Free & Open Source", text: "p7os is completely free and open source under the MIT License for personal and professional use." },
  ];

  const howToUse = [
    "Create Notebooks: Go to 'Notes' to create notebooks for different subjects like 'Work', 'Personal', or 'Projects'",
    "Add & Share Rich Notes: Inside a notebook, create notes with text, photos, camera snapshots, audio, and video, then share or copy them anytime",
    "Schedule Events: Use the 'Events' tab to access a full-page calendar. Click any day to add timed events and get reminders before they start while the app is open",
    "Sync Between Devices: Use the 'Sync' tab to transfer your data. Delta Sync exports only the latest changes for a fast, efficient update",
    "Backup Your Data: For safety, go to 'Sync' and use 'Create Full Backup' to save a complete copy of all your data to a single JSON file",
  ];

  const coreFeatures = [
    {
      title: "Digital Notebook",
      paragraphs: [
        "The p7os notebook environment is engineered to capture structured information on the go. Create and categorize multiple notebooks so business notes, personal goals, and project drafts stay organized. Each note acts as a rich multi-block canvas.",
        "Combine text blocks with photos, camera snapshots, audio recordings, and video clips, or share notes directly from the list. Because p7os processes everything locally, you get instant responsiveness without upload delays, stored safely in your browser database.",
      ],
    },
    {
      title: "Proactive Calendar",
      paragraphs: [
        "Manage your schedule with a clean monthly calendar view. Click any day to add timed events with detailed notes and clickable links, or jump straight back to Today with one tap.",
        "While p7os is open, it checks upcoming events and triggers local browser notifications (with an in-app toast fallback) one hour before scheduled appointments, keeping you on track without cloud accounts.",
      ],
    },
    {
      title: "Delta Sync & Full Backup",
      paragraphs: [
        "Move your data cleanly between desktop and mobile devices using Delta Sync, which exports only items added, updated, or deleted since your last sync into a lightweight JSON file (p7os_changes_*.json) you can transfer via AirDrop, Quick Share, or cable.",
        "For complete peace of mind, Full Backup packages your entire database into a single portable JSON file (p7os_full_backup_*.json) that you can archive locally and restore anytime in seconds.",
      ],
    },
  ];

  const techHighlights = [
    {
      label: "Frontend Stack",
      text: "Built as a 100% self-contained Single Page Application (SPA) with TypeScript, React 19, HTML5, CSS3 custom properties (Light & Dark themes), and locally bundled Tailwind CSS v4 via Vite, with zero external CDN scripts.",
    },
    {
      label: "Local Database",
      text: "Powered directly by the browser IndexedDB API (DigitalPlannerDB, schema v1) with persistent storage protection and three object stores: notebooks, notes (indexed by notebookId), and events (indexed by date), using UUID identifiers, lastModified timestamps, and tombstones for conflict-safe delta sync.",
    },
    {
      label: "Web & PWA APIs",
      text: "Uses MediaDevices and MediaRecorder for audio and video recording, HTML5 Canvas for camera captures, Web Share and Clipboard APIs for sharing notes, Web Notifications with toast fallback, plus a Web App Manifest and Service Worker (sw.js) for standalone PWA installation.",
    },
    {
      label: "Offline Architecture",
      text: "On first visit, the Service Worker (sw.js) reads index.html and precaches the app shell, icons, and hashed JS/CSS asset bundles locally. Subsequent launches work offline with a network-first shell fallback and cache-first hashed assets, while IndexedDB keeps all notes, media, and events available without internet access.",
    },
    {
      label: "Open Data Format",
      text: "All incremental syncs and full backups serialize into open, human-readable JSON via the FileReader and Blob APIs with zero proprietary lock-in.",
    },
    {
      label: "Bundle & Footprint",
      text: "Engineered as an Ultra Lightweight App (ULP) with a total production build of ~845 KB (0.83 MB) uncompressed, including React 19, bundled Tailwind CSS, application logic, service worker, manifest, and PNG icons, with ~190 KB transferred via gzip compression and zero external runtime dependencies.",
    },
  ];

  return (
    <div className="space-y-10 animate-fade-in text-[var(--text-color)]">
      <div>
        <h2 className="text-2xl font-bold text-[var(--header-text-color)] mb-3 text-center">About &amp; Manual</h2>
        <p className="text-lg text-center text-[var(--text-color-light)] max-w-3xl mx-auto">
          <strong>p7os</strong> | An Open-Source Professional Digital Planner, Secure, Private, Saves All Your Notes, Media, and Events Directly on Your Device. No Cloud, No Accounts, Just Your Data in Your Hands. Ultra Lightweight App (ULP), under 0.85 MB total.
        </p>
      </div>

      <div>
        <div className="grid grid-cols-1 gap-4">
          {principles.map((p, index) => (
            <div key={index} className="border border-[var(--border-color)] bg-[var(--bg-color)] p-4 rounded-lg">
              <h4 className="font-bold text-lg text-[var(--header-text-color)]">{p.title}</h4>
              <p className="text-[var(--text-color)]">{p.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">How To Use</h3>
        <ul className="space-y-3">
          {howToUse.map((step, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="flex items-center justify-center bg-brand-blue text-white rounded-full w-6 h-6 flex-shrink-0 mt-1 font-bold">{index + 1}</span>
              <span className="text-[var(--text-color)]">{step}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">Core Features</h3>
        <div className="space-y-5">
          {coreFeatures.map((feature, index) => (
            <div key={index} className="space-y-2">
              <h4 className="font-bold text-lg text-[var(--header-text-color)]">{feature.title}</h4>
              {feature.paragraphs.map((paragraph, pIndex) => (
                <p key={pIndex} className="text-[var(--text-color)]">{paragraph}</p>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">Add to Your Device</h3>
        <p className="text-[var(--text-color)] mb-4">
          Installing <strong>p7os</strong> on your device creates a direct shortcut on your home screen or dock for a standalone app experience.
        </p>
        <ul className="list-disc list-inside space-y-2 text-[var(--text-color)]">
          <li><strong>On Desktop (Chrome, Edge):</strong> Look for an install icon in the address bar (usually a computer with a down arrow).</li>
          <li><strong>On Android (Chrome):</strong> Tap the three-dot menu and select "Install app" or "Add to Home Screen".</li>
          <li><strong>On iPhone &amp; iPad (Safari):</strong> Tap the Share button, then scroll down and select "Add to Home Screen".</li>
        </ul>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">Advanced Features</h3>
        <ul className="list-disc list-inside space-y-2 text-[var(--text-color)]">
          <li>
            <strong>Quick Share &amp; Clipboard Copy:</strong> Share notes with photos, audio, and video via your mobile share sheet, or copy note text straight to your clipboard on desktop.
          </li>
          <li>
            <strong>Undo &amp; Safe Editing:</strong> Deleted notes, notebooks, events, or blocks can be restored within seconds via Undo, and leaving an edited note warns before discarding unsaved changes.
          </li>
          <li>
            <strong>Link Detection &amp; Global Search:</strong> Any web links you paste into your notes or event descriptions automatically become clickable, and the top bar searches all notes and events instantly.
          </li>
          <li>
            <strong>Automatic Updates:</strong> When a new version is ready, a notification will appear with a 'Refresh' button to load the latest improvements.
          </li>
        </ul>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">Security &amp; Privacy Architecture</h3>
        <div className="space-y-4">
          <div className="space-y-1">
            <h4 className="font-bold text-lg text-[var(--header-text-color)]">Zero-Collection Model</h4>
            <p className="text-[var(--text-color)]">
              Since <strong>p7os</strong> has no central server, there is no remote database to breach. Your records stay protected by your device's own passcode and biometric security, with zero external script CDNs, tracking scripts, analytics, or advertisements.
            </p>
          </div>
          <div className="space-y-1">
            <h4 className="font-bold text-lg text-[var(--header-text-color)]">True Data Ownership</h4>
            <p className="text-[var(--text-color)]">
              No registration means no password reuse risk or email leaks. In <strong>p7os</strong>, you are never the product; you own and control every byte of your data.
            </p>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">Technical Architecture &amp; Stack</h3>
        <ul className="list-disc list-inside space-y-2 text-[var(--text-color)]">
          {techHighlights.map((item, index) => (
            <li key={index}>
              <strong>{item.label}:</strong> {item.text}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">Open Source &amp; Creator</h3>
        <p className="text-[var(--text-color)] mb-2">
          <strong>p7os</strong> is the open-source edition created by <strong>Jan Klein</strong> and published at{' '}
          <a href="https://p7os.github.io/" target="_blank" rel="noopener noreferrer" className="text-[var(--brand-link-color)] hover:underline font-semibold">
            p7os.github.io
          </a>.
        </p>
        <p className="text-[var(--text-color)] mb-2">
          Built with a focus on speed, reliability, and true local privacy, <strong>p7os</strong> delivers a clean, inspectable digital workspace directly on your device without cloud dependencies.
        </p>
        <p className="text-[var(--text-color)]">
          Source code, documentation, and contributions:{' '}
          <a href="https://github.com/p7os/p7os.github.io" target="_blank" rel="noopener noreferrer" className="text-[var(--brand-link-color)] hover:underline font-semibold">
            github.com/p7os/p7os.github.io
          </a>
        </p>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">License</h3>
        <p className="text-[var(--text-color)]">
          Copyright © 2027 Jan Klein / p7os. Released as open-source software under the MIT License.
        </p>
      </div>

      <div>
        <h3 className="text-2xl font-semibold text-[var(--header-text-color)] mb-4">Contact</h3>
        <p className="text-[var(--text-color)] mb-4 font-bold">
          Have questions, feedback, or need a custom app? Feel free to get in touch.
        </p>
        <a href="https://ict.pages.dev/" target="_blank" rel="noopener noreferrer" className="inline-block bg-brand-blue text-white font-bold py-2 px-6 rounded-lg hover:bg-brand-blue/80 transition-colors duration-200">
          Contact Us
        </a>
      </div>

      <div className="border-t border-[var(--border-color)] pt-6 text-center">
        <p className="font-bold text-[var(--header-text-color)]">Secure. Private. Professional. p7os.</p>
      </div>
    </div>
  );
};
