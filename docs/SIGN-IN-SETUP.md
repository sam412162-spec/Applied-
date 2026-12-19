# Turning on Apple and Google sign-in

The app code is ready. Three outside services have to be set up first, in this order.
Nothing here can be done from the code: each step happens in your own account.

## Why the buttons don't work today

1. **The database is offline.** `uhtgrkvbksemgnxyevsz.supabase.co` has not answered since 11 December
   (see docs/REVIEW-LOG.md). Every sign-in, email included, goes through it. Only "Continue as Guest"
   works because it never talks to the server.
2. **The buttons were placeholders.** They were added on 18 December with a "coming soon" message,
   because Apple and Google were never switched on in Supabase.
3. **A code bug** would have stopped Apple and Google sign-in on the web link even once switched on:
   the app ignored the code that Supabase puts in the address when it sends people back. Fixed.

## 1. Supabase: get the database back

Sign in at supabase.com/dashboard.

- **If the Applied project shows "Paused":** open it and press **Restore project**. Wait for it to go green.
  The address and key stay the same, so skip to step 1c.
- **If it's gone, or can't be restored:**
  1. **New project**, name it Applied, pick the region closest to South Africa that's offered, set a database password and keep it safe.
  2. **SQL Editor > New query**: paste all of `supabase/schema.sql`, run it. Then the same with `supabase/fix-2026-12-11.sql`.
  3. **Project Settings > API Keys** (or **API**): copy the **Project URL** and the **publishable** key.
     Never copy the `service_role` / secret key into the app.

1c. **Authentication > URL Configuration**
- **Site URL:** `https://sam412162-spec.github.io/Applied-/`
- **Redirect URLs**, add all three:
  - `https://sam412162-spec.github.io/Applied-/**`
  - `exp://**` (Expo Go)
  - `applied://**` (a future store build)

## 2. Google (free)

At console.cloud.google.com, signed in with the Google account that should own Applied:

1. Create a project (top bar > **New project**, name it Applied).
2. **APIs & Services > OAuth consent screen** (shown as **Google Auth Platform**): **Get started**, app name Applied,
   your support email, audience **External**, your contact email, agree, **Create**.
3. **Clients > Create client**: type **Web application**, name Applied web.
   - **Authorised JavaScript origins:** `https://sam412162-spec.github.io`
   - **Authorised redirect URIs:** `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
     (your Project URL from step 1, plus `/auth/v1/callback`)
   - **Create**, then copy the **Client ID** and **Client secret**.
4. **Audience**: while the app is in **Testing**, only Gmail addresses you add under **Test users** can sign in
   (up to 100). Add your testers there, or press **Publish app** when you're ready for anyone to sign in.
5. Back in Supabase: **Authentication > Sign In / Providers > Google**, switch it on, paste the Client ID
   and Client secret, **Save**.

## 3. Apple (paid)

Sign in with Apple needs a paid Apple Developer Program membership (US$99 a year).
Leave the Apple flag off until you have one; the button keeps saying "coming soon".

With a membership, at developer.apple.com > **Certificates, Identifiers & Profiles**:

1. **Identifiers > +** > **App IDs**: bundle ID `com.applied.jobsearch`, tick **Sign in with Apple**.
2. **Identifiers > +** > **Services IDs**: identifier like `com.applied.jobsearch.web`, tick **Sign in with Apple** >
   **Configure**: primary App ID from step 1, domain `YOUR-PROJECT-REF.supabase.co`,
   return URL `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`.
3. **Keys > +**: tick **Sign in with Apple**, configure with the App ID, download the `.p8` file once. Note the Key ID and your Team ID.
4. In Supabase: **Authentication > Sign In / Providers > Apple**, switch it on. Client IDs: the Services ID
   (and `com.applied.jobsearch`). Secret key: make it from the `.p8` with the generator linked on that Supabase page.
   Apple makes this secret expire after 6 months, so it has to be renewed twice a year.

## 4. Switch the tester link on

GitHub repo > **Settings > Secrets and variables > Actions > Variables** tab > **New repository variable**:

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL from step 1 (only if it's a new project) |
| `SUPABASE_ANON_KEY` | publishable key from step 1 (only if it's a new project) |
| `AUTH_GOOGLE` | `on` |
| `AUTH_APPLE` | `on` (only after step 3) |

Then **Actions > Publish test version > Run workflow** on `claude/testable-app-version-gf4acl`.
The tester link updates in about two minutes; testers refresh the page.

## 5. Expo Go (QR code)

Copy `.env.example` to `.env`, fill in the same values, then on your laptop in the Applied folder:

```
npx eas-cli update --channel preview --message "Apple and Google sign-in"
```

In Expo Go, Google and Apple open in a browser sheet and come back to the app.
For a real iPhone store build, Apple's rules want the native Apple sign-in sheet (`expo-apple-authentication`); that's a later step.
