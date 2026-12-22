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

## 2026-12-17: Apple and Google sign-in buttons, real Cape Town ads

- **Sign-in screens** have "Continue with Apple" and "Continue with Google" (Google's multicolour G, drawn with react-native-svg) above the email form. Both are switched off in `OAUTH_READY` (context/AuthContext.tsx) and say "coming soon" when tapped. To switch them on: enable each provider in Supabase (Authentication > Providers). Google needs an OAuth client ID and secret from Google Cloud. Apple needs an Apple Developer account, a Services ID and a key. Native builds also need `expo-apple-authentication` and `expo-web-browser`. Apple requires Sign in with Apple on iOS when Google sign-in is offered.
- **Sample listings replaced** with 15 real Cape Town ads (data/jobs.ts, `CAPE_TOWN_JOBS`), checked by hand on 17 Dec 2026: 11 from Gumtree, 4 from Careers24. Each `url` is the ad's own page. `contact` holds only what the ad text publishes (2 emails, 2 phone numbers); otherwise the card says how the ad wants you to apply. Cards show Call and WhatsApp buttons for SA mobile numbers and a mailto link for emails, with the reference number in the subject.
- **Not included:** LinkedIn, Glassdoor and Reddit. LinkedIn blocks reading its job pages without signing in, the Glassdoor copies that could be read had expired, and no current Cape Town hiring posts turned up on Reddit. No invented posts were added to fill the gap.
- **This is a snapshot.** Ads close. A live feed needs a small server (a Supabase Edge Function) calling a job API, for example Adzuna, which lists South African jobs and returns each ad's own URL. Scraping LinkedIn or Glassdoor breaks their terms.
- **Signed-in users** still load the old `jobs` table from Supabase (invented seed data). Guests get the real snapshot. Point signed-in users at the snapshot or a live feed before testers sign in.
- Removed the unused `data/posts.ts` and `components/PostCard.tsx` (homepage links). New tests in `utils/contact.test.ts` check every bundled listing is a deep link with a post date and apply text. 37/37 tests, tsc clean.

## 2026-12-17 (later): tailored CV and cover letter for each job

- Tapping a job title or **Tailor my CV & cover letter** opens a screen for that ad (components/ApplyKit.tsx). It lists the ad's keywords (its requirements in the ad's own words, the skills it names and its tags) and marks each one as found in the CV or not. Found ones go to the top of the CV. A missing one is added only when the person taps it to say it is true, so nothing is invented.
- **Tailored CV:** name and contact, "Applying for", "Key skills for this role" (ad keywords first, then other CV skills), then the person's own CV text unchanged. **Cover letter:** addressed to the contact the ad names, quotes the reference, names the platform. Both are editable in the app, with a rebuild button.
- **Sending:** an ad with an email gets "Email" (mail app opens with the subject and the letter; the person attaches the saved CV). An ad with a mobile number gets "WhatsApp" with a short opening message. Every job gets "Save as Word" (.docx built on the device with fflate: a download on the web, the share sheet on a phone) and Copy (web) or Share (phone).
- The CV text is now kept on the device (AsyncStorage, capped at 30 000 characters) so it can be tailored. It still isn't uploaded. CVs added before this only kept skills, so the screen asks for the CV again.
- Added hospitality, cleaning and retail skills (waitering, barista, housekeeping, cleaning, POS, cash handling, Xero, Sage Pastel and others) to `utils/cvMatch.ts`, so match scores work for those jobs.
- Added `expo-sharing` (in Expo Go already). Tests: `utils/tailor.test.ts` covers keyword matching, synonyms (matric = National Senior Certificate, own transport = driver's licence), the CV and letter text and the Word file. 45/45, tsc clean.
- **Next step for better writing:** swap the template letter for one written by Claude, through a Supabase Edge Function so the API key stays off the phone. The keyword check stays as the guard against invented claims.
