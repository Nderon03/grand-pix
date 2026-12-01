# Setting up GRAND PIX

What you do once, in order. About an hour, most of it waiting for things to deploy.
Everything here is free tier.

## 0. Try it first (2 minutes, no accounts)

```bash
git clone https://github.com/Nderon03/grand-pix && cd grand-pix
npm install
npm run demo
```

Opens the whole app in your browser: the real 2026 grid and the Abu Dhabi finale, with made-up
players. To see the results screens, go to Garage → Race control → **Simulate the weekend**
(a made-up result, labelled SIMULATED; reloading the page resets the demo).

## 1. Check the data sources from your computer (5 minutes)

GRAND PIX scores everything from two free F1 data services, OpenF1 and Jolpica. Before trusting
them with a live weekend, run this on a race that has already happened:

```bash
npm run check:sources              # 2025 round 1
npm run check:sources -- 2026 20   # any finished round
```

It prints every question with what each source says and what the game would settle on.
Compare a few lines with the real results. Anything wrong, or anything marked
"→ admin" that should have settled on its own: send me the line and I'll fix the reader.

Then check the OUTSIDE LINE trivia answers against the F1 history database (the second source):

```bash
npm run bank:verify
```

Every line should be ✓. Anything ✗ stays out of the daily game until it's fixed; the Autopilot runs
the same check every day once it's set up.

## 2. Supabase (15 minutes)

1. Create a project at [supabase.com](https://supabase.com) (a new one, separate from BOOKED IT).
2. **SQL Editor** → New query → paste the whole of `supabase/setup.sql` → **Run**. That's every
   table, rule and the OUTSIDE LINE questions in one go (run it once, on the new project).
3. Quick testing with friends: **Authentication → Sign In / Providers → Email** → turn off
   **Confirm email**, so sign-ups work straight away. Turn it back on once you've set up SMTP (5).
4. **Authentication → URL Configuration**: Site URL `http://localhost:8081` for now; add
   `http://localhost:8081/**` and `grandpix://**` to Redirect URLs. Add your web address later.
5. **Authentication → Emails → SMTP**: Supabase's built-in email only reaches your own team and
   is rate-limited. Before inviting friends, connect a free SMTP sender (Resend works).
6. Optional, **Continue with Google**: same steps as BOOKED IT (Google Cloud OAuth client →
   Supabase → Sign In / Providers → Google), then set `EXPO_PUBLIC_OAUTH_PROVIDERS=google`.

## 3. Run the app against it (5 minutes)

```bash
cp .env.example .env
# fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
# (Project Settings → API; the anon / publishable key, never the service-role key)
npm run web
```

Sign up, then make yourself admin (**SQL Editor**, your id is in Authentication → Users):

```sql
update profiles set is_admin = true where id = '<your user id>';
```

The Garage tab now shows **Race control (admin)**.

## 4. The Autopilot (15 minutes)

It builds every Weekend Card, sends reminders, reads results and scores them. Deploy it:

```bash
npx supabase login
npx supabase link --project-ref <your project ref>
npm run functions:deploy
```

Then open `supabase/cron.sql`, fill in your service-role key and project URL where it says, and
run it in the SQL Editor. It schedules the Autopilot every 15 minutes.

Check it in the app: **Garage → Race control**. "Autopilot · Running" and a log mean it's working;
**Run now** runs it straight away. The first run fetches the calendar. Season picks open as soon
as the next season's calendar and entry list are published. Each Weekend Card appears on the
Monday of race week.

## 5. Put the web app online (10 minutes)

Netlify → **Add new site → Import from GitHub** → `grand-pix`. The build settings come from
`netlify.toml`. Under **Environment variables** add `EXPO_PUBLIC_SUPABASE_URL`,
`EXPO_PUBLIC_SUPABASE_ANON_KEY` and `EXPO_PUBLIC_APP_URL` (the Netlify address). Then add that
address to Supabase's Site URL and Redirect URLs (step 2.4).

A shareable **demo** site: a second Netlify site from the same repo with `EXPO_PUBLIC_DEMO=1`
and build command `npm run build:demo`, publish directory `dist-demo`.

## 6. Phones

`npm run ios` / `npm run android` with Expo Go works for testing. Push notifications and app store
builds need an EAS project (`npx eas init`, then `npx eas build`), the same as BOOKED IT.

## During a race weekend

- **Driver of the Day** always lands in Race control's queue after the race: tap the driver F1
  announced. Sprint Qualifying results do too (only one source covers them), with the answer
  pre-filled. "Use it" is one tap.
- If results leak before a session (a pre-recorded event, a timing glitch): **Lock now** on that
  section.
- Results publish about 3 hours after each session (the stewards' cool-down). Late penalties in
  the following 7 days rescore automatically and tell the players.
