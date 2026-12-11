# Applied: Release pipeline

Run before every tester or store release. Log results in `docs/REVIEW-LOG.md`.

1. Read `docs/REVIEW-LOG.md`. Do not repeat anything logged there.
2. Product brief: who it is for, what is in and out, success measure.
3. Department passes: UX/UI, Engineering, QA, Security and privacy, Content, Release.
4. Fix what can be fixed now. Mark the rest BACKLOG or OPEN with a reason.
5. Verify:
   - `npm run typecheck`
   - `npm test` (Node test runner, pure logic in `utils/*.test.ts`)
   - `npx expo export --platform web` builds
   - Backend reachable: the Supabase host in `lib/supabase.ts` resolves and sign-in works
   - Secret scan of `dist/`: no `service_role`, `sb_secret_`, `sk_live`, `sk_test`
6. Database changes go in a dated SQL file in `supabase/` and must be run in the Supabase SQL editor. Note in the log whether it was run.
7. Gate: nothing ships with an exposed secret, an open high bug, or invented content shown as real.

## Rules learned
- Job ids in the app must be the database uuids. Never render local mock data where the user can save or apply.
- `Alert.alert` does nothing on web. Use `utils/dialog.ts`.
- Never build PostgREST filter strings from user input.
- Upserts need an explicit `onConflict` that matches a unique constraint.
- Never show an integration as "Connected" unless it is.
