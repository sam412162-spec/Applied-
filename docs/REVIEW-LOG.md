# Applied: Review log

Read this before every release. Never repeat a mistake listed here.

## Round 1, 2026-12-11 (branch `claude/testable-app-version-gf4acl`)

### Product brief
- **For:** job seekers in South Africa. **Job:** browse job listings from several platforms in one place, save them, and track which ones you applied to.
- **In this release:** email sign-up and sign-in, job list with search and filters (Home, Search), save and unsave, mark applied by opening the listing, editable profile, sign out, web tester link.
- **Not in this release:** live job feeds (listings are seeded samples), source connections, payments, dark mode, notifications, delete account, store builds.
- **Success measure:** a tester can sign up, sign in, save a job, and still see it in Saved after closing and reopening the app.

Severity: H high, M medium, L low.

### UX/UI
| Sev | Finding | Status |
|---|---|---|
| H | No safe area on any tab screen. Headers render under the iPhone notch and status bar. | FIXED: `SafeAreaProvider` in App, `SafeAreaView` top edge on each tab screen |
| H | Fixed tab bar height (70) and padding ignored the home-indicator inset. | FIXED: removed fixed height, React Navigation handles the inset |
| H | Sign out, profile save errors and "Connect" used `Alert.alert`, which does nothing on web. Web testers could not sign out. | FIXED: `utils/dialog.ts` uses `window.confirm` / `window.alert` on web |
| M | No loading or error state on job lists. A failed fetch looked like "No jobs". | FIXED: `components/ListState.tsx` with spinner, error and Try again; pull to refresh on Home |
| M | Icon-only buttons (bookmark, clear search, show password, add/cancel skill) had no screen reader labels. | FIXED: `accessibilityLabel` and roles added; filter pills expose selected state |
| M | Touch targets under 44pt: bookmark (36), filter pills (~30), skill chips, connect buttons. | FIXED: larger icons and `hitSlop`; Apply and Retry have `minHeight: 44` |
| M | Low contrast grey text: `#aaa`/`#bbb` on white (2.3:1). Tab inactive colour, placeholders, counts, labels. | FIXED: raised to `#555` to `#777` range, tab inactive `#6b7280` (4.8:1) |
| M | Job card was a touchable with no action, so every tap flashed with no result. | FIXED: card is a plain `View` |
| L | Greeting always "Good morning", avatar always "A". | FIXED: time of day greeting, user initial |
| L | Search tab `autoFocus` opened the keyboard over the filters. | FIXED: removed |
| L | Profile edit modal could sit under the iOS keyboard. | FIXED: `KeyboardAvoidingView` |
| L | No "Clear filters" when filters return nothing. | FIXED |
| L | Dark mode not supported (`userInterfaceStyle: light`). | BACKLOG: planned with store release |

### Engineering
| Sev | Finding | Status |
|---|---|---|
| H | Screens rendered `MOCK_JOBS` with ids `'1'`..`'12'`, but `saved_jobs.job_id` and `applied_jobs.job_id` are uuid foreign keys. Every save failed on the server and the UI silently reverted. Applied state was never stored. | FIXED: new `context/JobsContext.tsx` loads jobs from Supabase (`jobs` table), mapped with `utils/jobs.ts mapDbJob` |
| H | `markJobApplied` upsert had no conflict target. A second apply on the same job hit the unique `(user_id, job_id)` constraint. | FIXED: `onConflict: 'user_id,job_id'` |
| M | Double tap on bookmark read stale state and sent insert twice, leaving UI and DB out of step. | FIXED: ref mirror plus in-flight guard per job in `SavedContext` |
| M | Save failure rolled back with no message. | FIXED: message shown |
| M | `applyToJob` marked applied even when the link failed to open, and did not catch `openURL` errors. | FIXED: open first, mark applied only after it opens |
| M | `fetchJobs` built a PostgREST `.or()` filter by string-concatenating user search text. Commas and brackets could change the query. | FIXED: filter removed from the server query; search runs on the client via `filterJobs` |
| M | Home and Search had duplicated filter logic. | FIXED: one `filterJobs` in `utils/jobs.ts` |
| M | `getSession()` had no catch. A storage error left the app on a spinner forever. | FIXED |
| M | `updateProfile` used `update`. If the sign-up trigger never made the row, edits "saved" to 0 rows and were lost. | FIXED: `upsert` on `id`; `fetchProfile` uses `maybeSingle` |
| L | Raw network errors ("Failed to fetch") shown on sign-in. | FIXED: `friendlyAuthError` |
| L | Async loads could set state after sign-out or a user switch. | FIXED: cancel flags in Saved, Profile; request id in Jobs |
| L | Sign out did nothing offline. | FIXED: falls back to local sign out |
| L | Unused `pg` dependency (Node-only Postgres client) in an app bundle. | FIXED: removed |
| L | Unused `@stripe/stripe-react-native`, `components/PostCard.tsx`, `data/posts.ts`, `fetchSubscription`. | BACKLOG: remove or wire up with payments |
| L | Folder layout is `screens/`, `components/`, `lib/` at root, not `src/`. | BACKLOG: move when adopting Expo Router |
| L | Typecheck: `npx tsc --noEmit`. | PASS |

### QA
| Sev | Finding | Status |
|---|---|---|
| M | No tests existed. | FIXED: `utils/jobs.test.ts`, 11 tests with boundaries (empty list, special characters, time-ago edges, greeting hours, missing DB fields). Run `npm test`. PASS 11/11 |
| M | Web export not verified. | PASS: `expo export --platform web` built; sign-in screen rendered in headless Chrome; sign-in attempt showed the friendly network error |
| H | Signed-in flows (Home, Search, Saved, Profile, save, apply) could not be run because the backend is down (see Release). | OPEN |

Manual device checks still needed (once the backend is back):
1. Sign up, confirm email, sign in on iPhone with a notch, Android, and the web link.
2. Save a job, kill the app, reopen: still saved. Unsave: gone after reopen.
3. Fast double tap on bookmark: ends saved or unsaved, matching Saved tab after reopen.
4. Apply Now opens the listing; Applied count goes up once, not twice on a second tap.
5. Airplane mode: Home shows the error state, Try again recovers.
6. Edit every profile field and a skill, reopen app: values persist.
7. Sign out on web: confirm dialog appears and returns to sign-in.
8. VoiceOver and TalkBack: bookmark, clear search and password toggle read their labels.

### Security and privacy
| Sev | Finding | Status |
|---|---|---|
| H | Secret scan of the web bundle and git history: only the Supabase publishable key is present. That key is designed to be public and RLS protects the data. No service role key, no Stripe secret. | PASS |
| M | RLS reviewed: profiles, saved_jobs, applied_jobs scoped to `auth.uid()`; jobs read-only for signed-in users; subscriptions read-only. | PASS |
| M | No server-side length limits on profile fields or applied status. | FIXED in `supabase/fix-2026-12-11.sql`. OPEN until H runs it in the SQL editor |
| L | Auth rate limits are Supabase defaults. Minimum password length 6. | BACKLOG: raise to 8 in Supabase Auth settings before store release |
| L | No logging of personal content in the client. | PASS |
| H | No privacy notice and no consent at sign-up. Users are in South Africa, so POPIA applies: purpose, responsible party, contact, Information Officer, rights to access and delete. | OPEN: needs H's legal name or company, contact email and Information Officer before the text can be written without invented details |
| M | No way to delete an account (POPIA right to deletion, and an App Store requirement). | OPEN: needs a server function with the service role (Supabase Edge Function), not the client |

### Content
| Sev | Finding | Status |
|---|---|---|
| H | All 12 listings are invented sample data (companies, salaries, descriptions) shown as if real, with "Apply Now". | FIXED: Home shows "Test build: these are sample listings, not live jobs." OPEN for store release: replace with a real feed |
| H | Indeed and LinkedIn shown as "Connected" when nothing is connected. | FIXED: all sources show "Soon" |
| M | A real government body ("SA Dept. of Labour") was attached to an invented internship and salary. | FIXED in `data/jobs.ts` and `schema.sql`; live DB fixed by `supabase/fix-2026-12-11.sql` (OPEN until run) |
| L | Em dashes in UI text ("Product Manager — EdTech", connect message). | FIXED in code and seed; live DB by the fix script |
| L | Stat "Jobs found" counted mock data. | FIXED: "Jobs listed" from the live list |
| L | No AI or prompt features in the app, so no prompt examples to run. | N/A |

### Release
| Sev | Finding | Status |
|---|---|---|
| H | **Backend is gone.** `uhtgrkvbksemgnxyevsz.supabase.co` returns NXDOMAIN from both the local resolver and Google DNS (8.8.8.8). Nobody can sign in. | OPEN: H to check the Supabase dashboard. If the project was deleted, create a new one, run `schema.sql` then `fix-2026-12-11.sql`, and update the URL and publishable key in `lib/supabase.ts` |
| M | No `eas.json`. | FIXED: development, preview (internal APK) and production profiles, remote app versioning |
| L | `package.json` name was `myapp`. | FIXED: `applied` |
| L | Identifiers `com.applied.jobsearch` (iOS and Android), version 1.0.0, EAS project linked. | PASS |
| M | No privacy policy URL for the store listing. | OPEN: depends on the privacy notice above |
| L | No store listing copy or screenshots. | BACKLOG |

### Gate
Does not ship. Open high items: backend down, signed-in flows untested, no privacy notice.

## Round 1 addendum, 2026-12-11: distribution
| Sev | Finding | Status |
|---|---|---|
| H | Project was on SDK 56. Store Expo Go only runs the latest SDK (58: iOS Expo Go 58.0.7, Android 58.0.6), so testers could not open it, by tunnel or update. | FIXED: upgraded to SDK 58 (React Native 0.88.2, React 19.3.0) |
| H | `eas update:configure` set runtime policy `appVersion` (runtime `1.0.0`). Expo Go only loads updates with an `exposdk:` runtime. | FIXED: policy `sdkVersion`, runtime `exposdk:58.0.0`. Switch to `fingerprint` or `appVersion` before making store builds |
| M | `@stripe/stripe-react-native` config plugin crashed `expo config` on SDK 58 (no `merchantIdentifier`). Package was unused. | FIXED: removed |
| L | `expo-font` peer dependency missing. | FIXED: expo-doctor 20/20 |
| - | EAS Update published to channel `preview`, update group `b551705d-437d-41b1-b6ff-b27542a3514f`. Manifest checked for iOS and Android; both bundles download. | PASS |

Persistent Expo Go link (latest update on `preview`, works with the laptop off):
`exp://u.expo.dev/1553a046-634b-45b5-8dc9-9ea66b8d5462?runtime-version=exposdk%3A58.0.0&channel-name=preview`
Publish a new version: `npx eas-cli update --channel preview --message "..." --environment preview`

## 2026-12-11: Live job search and CV matching

- **Source choice.** Remotive's free feed ignores the search term (every query returned the same 13 jobs), so it was dropped. Jobicy (`https://jobicy.com/api/jobs`, no key) handles keyword, level and region filters. Its terms: credit Jobicy with a link, and Apply must open the original ad. Both done (card credit line plus a footer link). Results are cached in memory for 30 minutes.
- **Limit, stated plainly in the app.** Jobicy lists remote jobs only, mostly open to set regions (USA, Europe). It has no South Africa filter. Adzuna (real SA listings) is still to come and needs a key plus a small server to hide it.
- **CV reading is on the device.** PDF (including Word and Chrome exports) and .docx are parsed in JavaScript. Only the file name and the skills found are stored (AsyncStorage, per user). The file and its full text are never kept or uploaded, so no new POPIA processing beyond the device.
- **Scanned PDFs have no text.** The app says so and offers "Paste text" instead.
- **Live jobs can't be saved yet.** Saved jobs are looked up from the sample list by ID, so the bookmark is hidden on live cards rather than saving something that would then vanish.
- **Bugs caught by tests before shipping.** "Node.js" counted as JavaScript (".js" matched). List items in job ads got blank lines between them. Every job scored 100% until the score was capped at 10 skills per ad.
- **Verified.** 29/29 tests (including real Word and Chrome PDFs and a real Jobicy response), tsc, expo-doctor 20/20, and a browser run: guest sign-in, live "sales" search (HTTP 200), CV upload through the real file picker (16 skills found), results ranked by match, no console errors. Not yet tried on a physical phone.
