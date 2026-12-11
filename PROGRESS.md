# Applied — Progress

A job-search app (Expo + React Native + TypeScript), backed by Supabase (auth, Postgres, row-level security).

## Where things stand

**Layer 1 — app (frontend):** React Navigation (bottom tabs: Home, Search, Saved, Profile), not Expo Router. Screens call Supabase directly through small `lib/*.ts` helpers — there's no mock/API service-switch layer, since there's only one real backend (Supabase) and no separate server to swap in.

**Layer 2 — data switch:** Not used. Supabase is the only data source; `lib/jobs.ts`, `lib/profile.ts`, `lib/savedJobs.ts` wrap it. `data/jobs.ts` is mock/sample job listings seeded into the `jobs` table (see `supabase/schema.sql`), not a separate mock mode.

**Layer 3 — backend:** Supabase (not Hono/Drizzle/Postgres from the generic playbook — Supabase already provides auth + Postgres + RLS, so there's no separate server to build). Schema: `profiles`, `jobs`, `saved_jobs`, `applied_jobs`, `subscriptions` (Stripe fields exist on `subscriptions` but nothing in the app calls Stripe yet).

**Layer 4 — distribution:**
- **Web test link (GitHub Pages):** set up via `.github/workflows/publish-test-version.yml`. Auto-builds and publishes `npx expo export -p web` to the `gh-pages` branch on every push to `main` or the active dev branch. **One-time manual setup still needed** (repo admin only, can't be done via API from a session): Settings → Actions → General → Workflow permissions → "Read and write permissions"; then Settings → Pages → Source → Deploy from branch → `gh-pages` / `(root)`. Once both are set, the link is `https://sam412162-spec.github.io/Applied-/`.
- **Expo Go / native:** not set up yet. Needs an EAS project linked to this GitHub repo (`eas init` + GitHub integration on expo.dev, under the user's own Expo account) before `eas update`/`eas build` can be triggered, including via the Expo MCP tools available in Claude sessions.

## Done this round
- Wired the Profile screen to the real `profiles` table (name, tagline, open-to-work, skills, salary/job-type preference, location) — previously 100% static/non-functional.
- Added sign-out (previously no way to log out at all).
- Job-source "Connect" buttons now explain they're not available yet instead of doing nothing.
- Added `react-dom` / `react-native-web` so the app also runs via `expo start --web`.
- Added GitHub Pages auto-publish workflow + `experiments.baseUrl` in `app.json` for subpath hosting.

## Not built yet (explicitly out of scope for this round)
- Payments (Stripe is a dependency, `subscriptions` table exists, nothing wired up).
- "AI data analysis" of any kind.
- Dark mode, notifications, privacy toggles, delete-account (App Store checklist items — not needed yet since this is pre-store tester testing).
- Expo Go / EAS Update distribution (needs the user's own Expo account).

## Known limitation of the Claude Code cloud sandbox
This container's network policy blocks `expo.dev`/`api.expo.dev` and the project's Supabase host directly, so CLI commands like `eas login`, `eas update`, or a live Supabase round-trip can't be exercised from inside a session. Two ways around it, both already in use or available:
1. GitHub Actions runs outside this sandbox and can reach `expo.dev` and anything else — hence the Pages workflow above.
2. The Expo MCP server (`mcp__Expo__*` tools, when connected) talks to Expo's API directly under the user's own account, bypassing the sandbox network entirely — but it needs an existing EAS project (`appId` or `@owner/app` full name) to target, which doesn't exist for this app yet.
