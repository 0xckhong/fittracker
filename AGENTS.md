---
description: Multi-Mac automatic Git sync, GitHub Pages build & PWA guardrails, and compact backup rules for FitTracker.
---

# Project Rules — fittracker

This repository powers the Chun Q personal nutrition & training tracker PWA (`FitTracker`):
- **GitHub Repo**: `https://github.com/0xckhong/fittracker`
- **Live iPhone PWA (GitHub Pages)**: `https://0xckhong.github.io/fittracker/` (served from the `gh-pages` branch via `npm run deploy`)

---

## 1. Multi-Mac Automatic Git Sync (`開工自動 Pull，完工自動 Push`)

This project is edited across multiple Macs (main Mac & Mac mini). Do **not** store the live git repository inside Google Drive / iCloud Drive sync folders; use GitHub (`origin/main`) as the single source of truth.

1. **Before modifying any file (Start of Task)**:
   - Verify you are on branch `main` (`git status`).
   - Run `git pull --rebase origin main` so commits pushed from the other Mac are pulled before making edits.
   - *(If local uncommitted edits exist, stash them first with `git stash --include-untracked`, run `git pull --rebase origin main`, then `git stash pop`.)*
2. **After completing and verifying changes (End of Task)**:
   - Run `npm run lint` and `npm run build` to ensure zero TypeScript or Vite build errors.
   - Run `git status` and `git diff` to verify changes are clean and contain **no** secrets (`.env.local`, API keys, tokens) and **no** personal JSON backup files (`*backup*.json`).
   - Automatically stage, commit with a concise descriptive message, run `git push origin main`, and run `npm run deploy` (which builds `dist/` and publishes to `gh-pages`) so both Macs and the live iPhone PWA stay synced without requiring the user to ask manually.

---

## 2. Architecture & Data Integrity Guardrails

1. **GitHub Pages Relative Paths**:
   - Keep `base: './'` in `vite.config.ts` and relative `./manifest.json` / `./icon-*.png` paths in `index.html` and `public/manifest.json` so the app works identically under `/fittracker/` on GitHub Pages, `/` on Netlify, and `localhost:3000`.
2. **Backward-Compatible Compact JSON Backups (<1 MB)**:
   - Preserve all backup keys: `profile`, `macroPresets`, `foodLogs`, `favorites`, `workouts`, `workoutTemplates`, `weightEntries`, `sleepEntries`, `dailyGoals`, `customExercises`, `appSettings`, `exportTimestamp`, `version`.
   - Always ensure every `FoodLogEntry` has a unique `logInstanceId` (do not deduplicate `foodLogs` by food `id`).
   - Strip base64 `imageUrl` thumbnails from `foodLogs` and `favorites` on load, import, and export so IndexedDB and JSON backups stay compact (~850 KB instead of 14+ MB).
3. **Security & Key Isolation**:
   - Never commit `.env*`, API keys, or personal JSON backup archives (`*backup*.json`) to git. Keep any user-entered personal password/token strictly in device `localStorage` (excluded from exported backups).
4. **Language Preference**:
   - Respond to the user in concise, natural Hong Kong Cantonese unless requested otherwise.
