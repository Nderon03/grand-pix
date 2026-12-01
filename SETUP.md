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

## 2. Supabase: GRAND PIX inside the BOOKED IT project (10 minutes)

GRAND PIX lives in its own schema (`grandpix`) and never touches BOOKED IT's tables, so it shares
the BOOKED IT project for free. Players use one account for both apps. To give it its own project
later, see [`MOVING.md`](MOVING.md).

1. Open the **booked-it** project → **SQL Editor → New query** → paste the whole of
   `supabase/setup.sql` → **Run** (once).
2. **Project Settings → Data API → Exposed schemas**: add `grandpix` (keep `public`) → **Save**.
3. **Authentication → URL Configuration → Redirect URLs**: add your GRAND PIX web address
   (`https://<site>.netlify.app/**`) once you have it. Leave the **Site URL** as BOOKED IT's.
   Don't change other Authentication settings — they're shared with BOOKED IT. Sign-up and
   password emails use BOOKED IT's email templates.
4. **Project Settings → API**: copy the **Project URL** and the **anon / publishable key**.

## 3. Run the app against it

```bash
cp .env.example .env
# fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
npm run web
```

Make yourself admin (**SQL Editor**, your id is in Authentication → Users):

```sql
update grandpix.profiles set is_admin = true where id = '<your user id>';
```

## 4. The Autopilot (15 minutes)

```bash
npx supabase login
npx supabase link --project-ref <the booked-it project ref>
npm run functions:deploy
```

This deploys **grand-pix-autopilot** next to BOOKED IT's own functions (it doesn't replace them).
Then fill in `supabase/cron.sql` (service-role key and project URL) and run it in the SQL Editor:
it adds a separate schedule, `grand-pix-autopilot`, and leaves BOOKED IT's schedules alone.

Check it: **Garage → Race control → Run now** in the app.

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
