<div align="center">
  <img src="public/icon.svg" alt="QuietDay logo" width="76" height="76" />
  <h1>QuietDay — Life Planner</h1>
  <p>
    A calm, local-first life planner for habits, tasks, calendar, personal finance,
    journaling, wellness, books, and vision — available as a Windows desktop app and web PWA.
  </p>

  <p>
    <a href="https://github.com/The-Clan-Killer/quietday-life-planner/releases/latest">
      <img src="https://img.shields.io/github/v/release/The-Clan-Killer/quietday-life-planner?style=flat-square&color=4f46e5" alt="Latest Release" />
    </a>
    <a href="https://github.com/The-Clan-Killer/quietday-life-planner/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/The-Clan-Killer/quietday-life-planner/ci.yml?branch=main&style=flat-square&label=CI" alt="CI" />
    </a>
    <a href="https://github.com/The-Clan-Killer/quietday-life-planner/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/The-Clan-Killer/quietday-life-planner/release.yml?style=flat-square&label=Windows%20Release" alt="Windows Release" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/github/license/The-Clan-Killer/quietday-life-planner?style=flat-square" alt="MIT License" />
    </a>
  </p>
</div>

---

## Download (Windows Desktop)

Download the latest Windows installer (`QuietDay-Setup-<version>.exe`) from [**GitHub Releases**](https://github.com/The-Clan-Killer/quietday-life-planner/releases/latest).

### Automatic Updates
The Electron desktop app checks GitHub Releases automatically on startup:
- Previously skipped versions (`Skip This Version`) are remembered via `electron-store` and ignored.
- New updates download quietly in the background via `electron-updater`.
- Once downloaded, a prompt offers **Restart & Update**, **Skip This Version**, or **Later**.

---

## Features

| Module | Highlights |
| :--- | :--- |
| **Today** | Live time-of-day animated sky hero (10 scenes, 5 sky modes), smart quick-add, water, mood & sleep check-ins |
| **Habits** | Custom SVG/emoji habit cards, 9-point alignment, streak banking (1 skip day earned per 7-day streak, up to 3), historical calendar |
| **Tasks** | 4-quadrant Eisenhower Matrix (`Do First`, `Schedule`, `Delegate`, `Later`), deadlines, and postpone tracking |
| **Calendar** | Month, Week, Day & Agenda views, 6 color labels, recurring series (`daily`, `weekly`, `monthly`), drag-and-drop rescheduling |
| **Finance** | Multi-account & custom-category ledger across 24 currencies, split expenses, radial spending wheel, and monthly budgets |
| **Journal** | Timestamped entries, Sunday Reset prompts, blank pages, 7 fonts, and an interactive `#hashtag` Constellation of Thought |
| **Wellness** | 7 guided breathing patterns, meditation timer with synthesized Web Audio singing bowl & ambient bed, and sleep tracker |
| **Books & PDF** | Study-room bookshelf, 14-day reading log, chapter authoring, and a local 3D page-flipping PDF reader (`pdfjs-dist`) |
| **Vision** | Tracked goals (`numeric`, `checklist`, `streak`, `steps`) with optional auto-sync and a glowing radial Vision Board |
| **Privacy & Themes** | 100% offline-first (`IndexedDB` + JSON backup), 5 themes (`Light`, `Dark`, `Sage`, `Peach`, `Midnight`), and PBKDF2 App Lock |

---

## Tech Stack

- **Desktop**: Electron, `electron-builder` (NSIS), `electron-updater`, `electron-store`
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Local Storage & Media**: `IndexedDB`, Web Crypto API (PBKDF2 SHA-256), `pdfjs-dist`, Web Audio API

---

## Project Structure

```text
.
├── .github/workflows/       # CI checks and automated Windows release workflow
├── electron/
│   └── main.js              # Electron main process + GitHub Releases auto-updater
├── public/                  # App icons and PWA assets
├── src/
│   ├── components/          # Reusable UI, modals, readers, charts, and sky/sleep art
│   ├── data/                # Built-in habit assets and 2026 demo dataset
│   ├── store/               # React context store & XP/trophy engine
│   ├── types/               # Shared TypeScript definitions and constants
│   ├── utils/               # IndexedDB storage, crypto, calendar, PDF & media helpers
│   └── views/               # Page views for each planner module
├── index.html
├── package.json
└── vite.config.ts
```

---

## Local Development

**Prerequisites:** Node.js 20+ (Node 22 recommended) and npm.

```bash
# 1. Install dependencies
npm install

# 2. Start the web dev server (http://localhost:3000)
npm run dev

# 3. Type-check and build production web assets
npm run lint
npm run build

# 4. Build the Windows NSIS installer locally into release/
npm run dist -- --publish never
```

---

## Creating a New Release

1. Update `"version"` in `package.json` (e.g. `1.0.1`).
2. Commit the version bump and push a matching `v*` tag:
   ```bash
   git tag v1.0.1
   git push origin main v1.0.1
   ```
3. GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) automatically builds and publishes `QuietDay-Setup-<version>.exe`, its `.blockmap`, and `latest.yml` to GitHub Releases.

---

## License

Released under the [MIT License](LICENSE).
