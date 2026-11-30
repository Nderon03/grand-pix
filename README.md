# GRAND PIX

**Unofficial F1 predictions for groups of friends — plus OUTSIDE LINE, daily F1 trivia.**

Call every race weekend before Parc Fermé: pole, podium, fastest lap, safety car, will the inters
come out, Driver of the Day, teammate battles. Picks stay hidden until each session locks, then the
group's picks are revealed. Results are read from timing data and scored automatically. Bold calls
(the ones your friends got wrong) earn more.

> GRAND PIX is an independent fan game. It is not affiliated with, endorsed by or connected to
> Formula 1, the FIA or any team. It is free to play, with no betting and no prizes. Driver, team
> and race names are used only as plain text to describe real events.

Status: design stage. The full game design is in [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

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
