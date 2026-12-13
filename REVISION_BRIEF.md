# FitTracker v1.7 — revision brief (for future agents)

## Goal
Mobile PWA at https://myownfitness.netlify.app for Chun Q nutrition + training logs.

## Must keep
- Backward-compatible JSON backup: existing keys `profile, macroPresets, foodLogs, favorites, workouts, workoutTemplates, weightEntries, sleepEntries, dailyGoals, exportTimestamp, version`
- New optional keys only: `customExercises`, `appSettings`
- Old 1.6.0 backups must import without data loss
- IndexedDB keys remain; add `fitness_custom_exercises`, `fitness_app_settings`

## Features shipped / required
1. Custom + editable exercise names (session rename, library manager, add custom)
2. Simple nutrition: remaining P/C/F/kcal + quick gram entry
3. AI macros via Gemini (text + photo); Google search fallback
4. Apple Health weight: import export.xml / CSV (no live HealthKit on web)

- Text lookup calls Google Cloud Agent Platform from `/.netlify/functions/lookup-label`. Packaged foods with a size try a label first. Any other food, or a missed label, returns an AI estimate and still requires confirm before log. The key stays on Netlify.
- Deploy: `npm run build` then `npx netlify-cli deploy --prod --dir=dist --functions=netlify/functions`. Function needs `GEMINI_API_KEY` at runtime.

## Non-goals
- Do not require re-logging historical food/workouts
- Strip heavy base64 `imageUrl` food thumbnails from logs/backups to keep storage compact (<1MB)
- No PEDs / medical claims in UI copy
