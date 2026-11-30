# GRAND PIX

**Unofficial F1 predictions for groups of friends — plus OUTSIDE LINE, daily F1 trivia.**

Call every race weekend before Parc Fermé: pole, podium, fastest lap, safety car, will the inters
come out, Driver of the Day, teammate battles. Picks stay hidden until each session locks, then the
group's picks are revealed. Results are read from timing data and scored automatically. Bold calls
(the ones your friends got wrong) earn more.

> GRAND PIX is an independent fan game. It is not affiliated with, endorsed by or connected to
> Formula 1, the FIA or any team. It is free to play, with no betting and no prizes. Driver, team
> and race names are used only as plain text to describe real events.

Status: everything built — game engine, database, app, OUTSIDE LINE, Autopilot, admin. **To set it up, follow [`SETUP.md`](SETUP.md).**
The full game design is in [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

## Try it without a backend (demo mode)

```bash
npm install
npm run demo        # opens the web app on made-up data, nothing leaves the device
```

Demo mode (`EXPO_PUBLIC_DEMO=1`) runs the whole app on an in-memory copy of the database
(`src/demo/`): a finished weekend scored by the real engine, this weekend's sprint card, season
picks and a group of friends. Drivers and teams are made up. A real build never turns it on.

## Run it for real

```bash
cp .env.example .env    # your Supabase URL + anon key
npm run web             # or: npm run ios / npm run android
```

Supabase: apply `supabase/migrations/*.sql` in order, set the Site URL and redirect URLs under
Authentication → URL Configuration, and make yourself admin:
`update profiles set is_admin = true where id = '<your user id>';`

## How the app is laid out

```
app/
  (tabs)/index.tsx      Weekends: the next weekend as a poster, season-picks nudge, results
  (tabs)/season.tsx     Season picks (WDC, WCC… made once, final) and the championship table
  (tabs)/groups.tsx     groups: create, join by code, everyone
  (tabs)/me.tsx         stats, badges, Spoiler Shield, sign out
  weekend/[id].tsx      the Weekend Card: a tab per section, sliding questions, podium P1–P3,
                        Push Lap, Confirm → start lights red → green, Parc Fermé lights out,
                        reveal + splits, results, the shareable weekend recap
  group/[id].tsx        standings (last weekend / season), invite, host tools
src/components/StartLights.tsx   the gantry, "Picks confirmed" and "Lights out"
src/components/Logo.tsx          the chequered-X mark and the GRAND P(R)IX intro
src/lib/standings.ts             league tables, worked out on the device so Spoiler Shield
                                 can leave out sessions you haven't revealed
```

Built the same way as BOOKED IT: Expo + React Native Web + TypeScript, Supabase, Netlify.

## Tests

```bash
npm run test:unit   # the game engine: rules, scoring, settling
npm run test:db     # database rules against a throwaway local Postgres (needs Postgres 15+)
```

## Database

One migration so far: [`supabase/migrations/20270101000001_init.sql`](supabase/migrations/20270101000001_init.sql).
A weekend is split into sessions (sections). Each section locks at its own session's start
(Parc Fermé), has its own Push Lap and its own "Confirm picks". Picks only go through
`submit_pick()`, which checks the lock on the server clock; other players' picks stay hidden
until that section locks; scores are only ever written by the settle function.
