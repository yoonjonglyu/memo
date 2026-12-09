# 📝 MemoFlow: Simple Memo & Volatile Planner

<p align="center">
  <a href="https://github.com/yoonjonglyu/memo/blob/main/README.md"><strong>English</strong></a> | 
  <a href="https://github.com/yoonjonglyu/memo/blob/main/packages/demo/README.md">한국어</a>
</p>

> **"Fast to Record, Light to Manage"**  
> A **local-first volatile planner** designed for instant memos, short-term scheduling, and Tetris-inspired block workflows without bloat.  
> Experience seamless continuity across Android, Windows, and Web with block-level Google Drive synchronization.

---

## 🔹 Service Concept

MemoFlow aims for lightness and focus, distinguishing itself from heavy calendars or bloated note-taking apps.

- **Short-term Focus**: Built for volatile tasks and thoughts you record quickly, complete, and clear.
- **Tetris Design**: Color-coded blocks (`Memo`, `Todo`, `Note`, `Draft`, `Focus Timer`, `Counter`) that hold, rotate, pack tightly into a dense grid, and clear with daily combos.
- **True Local-First**: `IndexedDB` (`memoflow_db`) primary storage with automatic lossless migration and fallback to `localStorage`, plus Capacitor Filesystem for offline reliability.

---

## 🚀 Key Features

### 1. 6 Tetris Block Types & Volatile UX

- **6 Block Types**: `Memo` (quick notes), `Todo` (checklists with `Clear Block` when 100% done), `Note` (structured headings & lines), `Draft` (long-form editor with character count), `Focus Timer` (5m/10m/25m presets + Web Audio arcade chime & browser notifications), and `Counter` (habit/tally tracker with optional target).
- **HOLD Slot & Block Rotation**: Pin priority blocks to the top `HOLD SLOT`, or rotate blocks between `Normal (1×1)`, `Wide (2×1)`, and `1-Line Compact` views inside a `grid-flow-dense` layout.
- **Auto-Expire TTL, Undo & 30-Day Trash**: Set block expiration (`Today`, `24h`, `7d`, or `∞`), recover deleted/cleared blocks immediately via the `Undo` toast, or restore/purge items from the 30-day local Trash.
- **Search, `#tag` & Type Filters**: Instant `Ctrl/Cmd + K` search, automatic `#tag` filter chips, and interactive 4-color block type filters.
- **Daily Clear Combo & Flow Log**: Track activity and status logs in `FlowLog` with today's clear count, combo chain, score, and Tetris rank (`READY` → `T-SPIN MASTER`).
- **Theme Presets**: Switch effortlessly between `Light`, `Dark`, and `Tetris` (arcade grid + neon boost) themes.

### 2. Local-First Storage & Smart Sync

- **Block-Level Google Drive Sync (LWW)**: Synchronize blocks and `FlowLog` across devices using your personal Google Drive (`MemoFlow/backup.json`) with Last-Write-Wins merging, tombstone propagation, and a pre-sync Diff preview—no backend server required.
- **Automatic Rollback Snapshots**: Saves up to 5 local snapshots automatically before Smart Sync, Force Download, or JSON Import so you can roll back anytime offline.
- **v1 / v2 Backward-Compatible Export & Import**: Export in `JSON` (schema v2), `Markdown`, or `HTML`, and import both legacy v1 array backups and v2 backups without data loss.

### 3. Multi-Platform & Monorepo Packages

- **Mobile**: Native Android app powered by **Capacitor 8**.
- **Desktop**: Windows standalone app powered by **Electron 23** & **Electron Forge 6**, plus PWA support via Workbox.
- **Web**: Instant browser access via Webpack 5 bundle.
- **Monorepo Packages**:
  - `packages/demo` (`memo-flow`, `v2.0.8`): Main cross-platform MemoFlow application.
  - `packages/isa-react-memo` (`isa-react-memo`, `v1.0.0`): Standalone React component library exporting all 6 block types, theme/size support, and local-first backup/LWW sync utilities.

---

## 🛠 Tech Stack

| Category | Tech Stack |
| :--- | :--- |
| **Core** | `React 18`, `TypeScript 4.9`, `Recoil`, `Axios`, `isa-util` |
| **Styling** | `Tailwind CSS 4`, `Styled-components 5`, `FontAwesome 6` |
| **Storage & Sync** | `IndexedDB` (`memoflow_db`), `localStorage`, Google Drive API v3 |
| **Build & Tool** | `pnpm` Workspace, `Lerna 6`, `Webpack 5`, `Babel 7`, `Workbox` |
| **Platform** | `Capacitor 8` (Android), `Electron 23` (Desktop) |
| **Testing & Docs** | `Jest 29`, `React Testing Library`, `Storybook 8`, `MSW 2` |

---

## 📈 Version Log

Explore UI milestones on Chromatic and recent platform releases:

- [**Initial Version**](https://64105a493828b256671845d2-ijtzcntnsm.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-ui-atoms-floatbtn--basic): UI Atom-level design.
- [**v1.0.1**](https://64105a493828b256671845d2-pphrrzkvqx.chromatic.com/?path=/docs/%EB%A9%94%EB%AA%A8-page-index--docs): Page-level documentation.
- [**v2.0.0**](https://64105a493828b256671845d2-kcsdeyunzi.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-page-index--basic): Interaction testing applied.
- [**v2.0.2**](https://64105a493828b256671845d2-wlfyjvsxmm.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-page-index--basic): Onboarding tutorial + App edge + Android Back Exit UX.
- [**v2.0.6**](https://64105a493828b256671845d2-upakptadnq.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-page-index--basic): Memo sorting + Google Drive Sync + Privacy Policy.
- **v2.0.7**: Flow Log activity & status timeline (`FLOW_LOGS`).
- **v2.0.8**: Local-first `IndexedDB` repository with v1 auto-migration, block-level LWW Smart Sync + Diff preview, local rollback snapshots, `HOLD` slot, block rotation (`1×1`/`2×1`/`Compact`), `TTL` auto-expire, 30-day Trash & Undo toast, `Ctrl+K` search & `#tag` filters, `Focus Timer` (audio/notifications) & `Counter` blocks, daily clear combo, `Light`/`Dark`/`Tetris` themes, and `isa-react-memo` v1.0.0.

---

## 📦 Installation & Setup

```bash
# 1. Clone the repository
git clone https://github.com/yoonjonglyu/memo.git
cd memo

# 2. Install workspace dependencies
pnpm install

# 3. Configure environment variables in packages/demo/.env
# googleClientId=your_google_web_client_id
# googleDevKey=your_google_developer_key
# googleClientIdAndroid=your_google_android_client_id

# 4. Run scripts (packages/demo)
pnpm --filter memo-flow dev        # Launch Web dev server (http://localhost:38888)
pnpm --filter memo-flow build      # Production build (outputs to packages/demo/dist)
pnpm --filter memo-flow dev:pc     # Launch Electron desktop app (run build first)
pnpm --filter memo-flow storybook  # Launch Storybook 8 UI environment (http://localhost:6006)
pnpm --filter memo-flow test       # Run Jest test suite

# 5. Library package scripts (packages/isa-react-memo)
pnpm --filter isa-react-memo build # Build dist/ JS & .d.ts declarations
pnpm --filter isa-react-memo test  # Run package smoke & domain tests
```

---

## 📁 Project Structure

```txt
packages/
├── demo/                         # Main MemoFlow application (v2.0.8)
│   ├── src/
│   │   ├── api/                  # Axios client, MemoApi facade, Google Drive v3 API
│   │   ├── components/           # Atomic Design UI (atoms, molecules, organisms, layouts)
│   │   ├── domain/               # Block entities, v1/v2 migration, Block Registry, combo engine
│   │   ├── features/             # Domain UI features (memo, setting, log)
│   │   ├── hooks/                # ViewModel & domain hooks (useMemo, useConfig, useGoogleDrive, etc.)
│   │   ├── mocks/                # MSW handlers & browser worker
│   │   ├── pages/                # Main IndexPage
│   │   ├── providers/            # ModalProvider portal context
│   │   ├── repositories/         # BlockRepository (IndexedDB, LocalStorage, Memory)
│   │   ├── services/             # driveService, syncEngine (LWW), snapshotService, notificationService
│   │   ├── store/                # Recoil atoms & selectors (memo, config, log, sync, toast)
│   │   └── index.css             # Tailwind 4 tokens & Light/Dark/Tetris theme presets
│   ├── electron/                 # Electron main & preload scripts
│   └── android/                  # Capacitor 8 Android native project
└── isa-react-memo/               # Standalone local-first React block library (v1.0.0)
```

---

## 🚀 Recommended For...

✔ Users who prefer writing quick notes and clearing them as soon as they're done.  
✔ Managing short-term sprints, checklists, and daily goals with Tetris-style focus.  
✔ Anyone wanting a lightweight local-first planner with personal Google Drive sync instead of a heavy calendar app.

📌 **Go to MemoFlow (Web) → [🔗 Project Link](https://yoonjonglyu.github.io/memo/)**  
📌 **Go to MemoFlow (Android) → [🔗 Google Play Link](https://play.google.com/store/apps/details?id=com.yoonjongryu.memo)**

---

## 🤝 Contributing

This project was developed as a personal portfolio and daily productivity tool. Code reviews, feature suggestions, and bug reports via Issues are always welcome!

- **Author**: ISA ([@yoonjonglyu](https://github.com/yoonjonglyu))
- **License**: [Apache License 2.0](https://github.com/yoonjonglyu/memo/blob/main/LICENSE) — Copyright 2023-2026 ISA (`packages/isa-react-memo` is MIT licensed).
