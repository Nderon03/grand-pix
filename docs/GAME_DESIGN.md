# GRAND PIX — Game Design

An independent, unofficial Formula 1 prediction game for groups of friends, plus **OUTSIDE LINE**,
a daily F1 trivia game. Built the same way as BOOKED IT, which was built the same way as MATCHDAY.

Status: design draft, before development. Every number here can be tuned.

---

## 0. Names and words used in the app

| Thing | Name | Why |
|---|---|---|
| The app | **GRAND PIX** | *Pix* = picks, *Prix* = Grand Prix |
| Logo / intro | **GRAND P(R)IX** | The R sits in faded brackets. On the intro it gets knocked out and the word closes up to GRAND PIX |
| The moment picks lock | **Parc Fermé** | In F1, parc fermé is when the cars are locked and can't be changed. Same idea |
| Your boosted pick (BOOKED IT's "Lock"), one per section | **Push Lap** | You go all in: double points, but crashing out on a safe pick costs points |
| A long shot that lands (BOOKED IT's "Blinder") | **Send It** | "Only 1 of 9 of you sent it" |
| Daily trivia mode (BOOKED IT's DEEP CUT) | **OUTSIDE LINE** | The brave move round the outside where nobody else goes. The rarer your correct answer, the more it scores |
| Share card | **Receipt** | Same as BOOKED IT: "CALLED IT — only 1 of 9 picked this" |

The name is always written **GRAND PIX** in text, links, the store title and share text. The bracketed
**P(R)IX** is only used in the logo and intro animation.

---

## 1. The game in one paragraph

Before every race weekend the app publishes a **Weekend Card**: a short set of questions about
qualifying, the sprint (on sprint weekends) and the race. Each section of the card goes into
**Parc Fermé** (locks) when its session starts. After that, everyone's picks for it are revealed,
so you can see who went bold. When the session ends, results are read from timing data and
points are awarded automatically. Being right when your friends were wrong pays more.
Leaderboards update for the weekend, the season and all time. Between weekends, **OUTSIDE LINE**
gives you a reason to open the app every day.

## 2. The race-weekend loop

1. **Card drops** on the Monday of race week (Monday of the first race in a double/triple header,
   for all of them).
2. **Pick.** About 2 minutes. One tap per question. Questions slide one to the next, and each
   section folds into a one-line summary when it's done (§10).
3. **Confirm picks** at the end of the card. A short "Picks confirmed" moment plays, then you go
   back home. Your group sees who has confirmed.
4. **Parc Fermé.** Each section locks at the start of its own session:

   | Weekend | Section | Locks at |
   |---|---|---|
   | Normal | Qualifying | Qualifying start |
   | Normal | Race | Race start (lights out, scheduled time) |
   | Sprint | Sprint Qualifying | Sprint Qualifying start |
   | Sprint | Sprint | Sprint start |
   | Sprint | Qualifying | Qualifying start |
   | Sprint | Race | Race start |
   | Any | Weekend questions | Together with the first section (they're part of it) |

   So a normal weekend has **2 sections** and a sprint weekend has **4**. Sprint Qualifying and
   the Sprint each get their own section, only on sprint weekends.

   Because the race section stays open until lights out, you can make or change your race picks
   **after qualifying**, once you know the grid. The app nudges you when qualifying ends:
   "The grid's set. Check your race picks."

   The lock animation is the five red start lights coming on one by one and then going out.
   Then the reveal shows: "6 of 8 of you have Verstappen on pole."
5. **Results in → points.** Settled automatically from timing data (§7).
6. **Receipt and weekend recap.** One shareable card: score, correct/total, rank, your best call,
   and badges earned (Perfect Card, Send It).
7. **Spoiler Shield.** Notifications never contain results. Many people watch qualifying and races
   delayed. Results, leaderboards and receipts stay blurred until you tap to reveal.

## 3. Scoring (copied from BOOKED IT, all numbers tunable)

- **Base points per question** reflect how hard it is (§4 lists each one).
- **Bold Call bonus.** A correct pick earns more the fewer people in your group made it:
  `points = base × clamp(1.25 / (share + 0.25), 1, 3)`.
  - If 75% or more picked it: ×1 to ×1.25. Half: ×1.67. One in four: ×2.5. 10% or fewer: ×3.
  - In groups of fewer than 3 people the global share is used. The global league always uses
    the global share.
- **Push Lap.** **One per section**: one for Qualifying and one for the Race, plus one each for
  Sprint Qualifying and the Sprint on sprint weekends. Each goes on a question in its own section
  and can be moved until that section goes into Parc Fermé. The first section's Push Lap can also
  go on a weekend question.
  - Right → `2 + 2 × max(0, 0.5 − share)`, so ×2 rising to ×3 for rare picks.
  - Wrong → `−max(5, penalty)`. The penalty is set per option, so safe picks cost a lot and long
    shots cost little. Example: "Pole sitter wins the race? Yes" is a safe pick, and a wrong
    Push Lap on it costs −20. Pushing on a backmarker to score points and missing costs −5.
  - Some questions are `pushable = false` when even that isn't enough (very lopsided ones).
- **Cap:** no single pick is worth more than ×5 its base points (Bold Call × Push Lap × early bonus).
- **Void questions** score 0 for everyone, and a Push Lap on one is refunded.
- **Tie-breaks** on the weekend leaderboard: more correct picks, then the bolder correct picks,
  then who confirmed first.
- **Seasons** follow the F1 season. Missing a weekend is allowed.
- **Head-to-heads:** each week your group gives you a new head-to-head opponent (round robin),
  same as BOOKED IT. Your record is tracked.

## 4. Question library

Rule for every question: it must settle **objectively** from official classification and timing,
using a **fixed list of options**. Never free text. Questions that name a driver use the
**type-a-name picker** (start typing, matching drivers come up). The list is the weekend's
entry list, ordered alphabetically so it never hints at the "obvious" answer.

### 4.1 Qualifying (Sprint Qualifying is its own section with a smaller version of this set)
| Question | Options | Base | Settles from |
|---|---|---|---|
| Who takes pole? | Each driver | 15 | Qualifying classification |
| Who's on the front row with them? | Each driver | 15 | Classification P2 |
| Best-qualifying team | Each team | 10 | Classification |
| Gap from pole to P2 | Under 0.1s · 0.1–0.25s · Over 0.25s | 15 | Q3 times |
| Will [named driver] reach Q3? | Yes / No | 10 | Classification (1–10) |
| Biggest name knocked out in Q1 | Asked as "Which of these is out in Q1?" from 4–5 named drivers, plus "None of them" | 20 | Classification (16+) |
| Teammate battle: who qualifies ahead? | The two drivers | 10 | Classification order |

### 4.2 Race (the Sprint is its own section with a smaller version of this set)
| Question | Options | Base | Settles from |
|---|---|---|---|
| Winner | Each driver | 10 | Final classification |
| Podium (any order) | Pick 3 drivers. Points per correct name | 10 each | Final classification |
| Exact podium order | Bonus if all 3 are in the right places | 30 | Final classification |
| Fastest lap | Each driver | 15 | Lap times. If times are equal, whoever set it first (F1's own rule) |
| Does the pole sitter win? | Yes / No | 10 | Grid + classification |
| Winner's starting position | Pole · 2–3 · 4–10 · 11+ | 15 | Starting grid |
| Safety car? | Yes / No | 10 | Race control messages (a full safety car deployed at any point, including the start) |
| Virtual safety car? | Yes / No | 10 | Race control messages |
| Red flag? | Yes / No | 15 | Race control messages |
| Will inters or wets be used? | Yes / No | 15 | Tyre stints: any car runs an intermediate or wet tyre during the race, including laps behind the safety car. The formation lap and anything before the start don't count |
| Number of non-finishers | 0 · 1–2 · 3–4 · 5+ | 20 | Final classification (DNF, DNS-after-grid, DSQ all count) |
| First retirement | Each driver, plus "Nobody retires" | 20 | Lap of retirement. Same lap → the earliest by time. Lap 1 incidents → admin confirms |
| Driver of the Day | Each driver | 15 | Announced by F1 (fan vote). Always confirmed by an admin with the evidence shown (§7.4) |
| Teammate battles (2–3 per card) | The two drivers | 10 | Higher in final classification. DSQ counts as last. Both DNS → void |
| Top-10 finish for [named driver]? | Yes / No | 10 | Final classification |

### 4.3 Weekend questions
- Will the same driver take pole and win? (Yes / No)
- Will one driver get pole, the win and fastest lap? (Yes / No) (a "Grand Chelem lite")
- Sprint weekends: will the sprint winner also win the race? (Yes / No)

### 4.4 Futures (long-range picks)
These open early and pay more for calling them early (the BOOKED IT Rumble rule): picks made
earlier score up to ×1.5. You can change your pick, but changing it resets the early bonus.
- **Drivers' champion** and **Constructors' champion**: opens at pre-season testing, settles at
  the final race (or the moment it's mathematically decided).
- **Season picks are made once and can't be changed.** That makes an early call a real
  commitment, which is what the early bonus pays for. Picking one is the only place the app asks
  "are you sure?" (an in-app dialog), then plays the lights: five reds, then green, "LOCKED IN".
- **Number of different race winners** this season: 1–3 · 4–5 · 6–7 · 8+.
- **A first-time race winner this season?** (Yes / No)
- **Top-scoring rookie.**
- Mid-season futures can be added, e.g. "Who leads the championship at the summer break?"

### 4.5 Questions we deliberately don't ask
Anything subjective or badly reported: "Will X crash?", "best overtake", radio messages,
"who gets a penalty" (too dependent on how the stewards announce it), pit-stop times,
number of overtakes, anything from rumours or team news.

## 5. Card lifecycle

```
draft → published → (updated N times) → section locks → settling → settled (→ corrected)
```
- The card is built automatically from the calendar and the entry list (§8, Autopilot).
- **Driver change before the lock** (reserve driver replaces someone): the entry list updates.
  Picks on the replaced driver are cleared and that player gets a notification.
- **Driver change after the lock**: picks naming a driver who doesn't take part in that session
  are void **for that player only** (0 points, Push Lap refunded). The question still stands for
  everyone else.

## 6. Timing and lock rules
- All times stored in UTC and shown in local time.
- Each section locks at its session's **scheduled** start. If a session is delayed, the lock stays
  at the scheduled time (nothing can be known yet). If a session is brought forward, the lock
  moves with it.
- Locking is enforced on the server (the pick function rejects anything after the lock), not
  just in the app. The server's time decides.
- **Emergency lock:** an admin can lock a section at once.

## 7. Results: automatic, and never made up

**Principle (same as BOOKED IT):** scoring is deterministic code running on verified, structured
results. No AI ever decides a result. If we can't verify it, we wait. Being late is better than
being wrong.

### 7.1 Why F1 is easier than wrestling
F1 timing data is published as structured data, so there's no article reading.
- **OpenF1** (openf1.org): sessions, starting grid, laps and lap times, tyre stints (with
  compound), race control messages (safety car, VSC, flags), positions, and results.
- **Jolpica-F1** (api.jolpi.ca, the replacement for the Ergast API): schedule, entry lists,
  qualifying, sprint and race classifications, standings, and full history back to 1950.

> Exact endpoint and field names were not checked for this draft, because the docs couldn't be
> reached from the build environment. Confirm them, and both sites' terms of use, before building
> the reader.

### 7.2 Pipeline
1. **Collect.** After a session ends, poll both sources every 15 minutes (BOOKED IT's cron).
2. **Agree.** Classification questions (pole, podium, winner, teammate battles, non-finishers)
   settle only when **both sources agree**. One source only → wait. They disagree → admin queue.
3. **Single-source questions.** Tyre compounds, safety car/VSC/red flag and lap times only come
   from OpenF1. They settle from it, but only after the cool-down below, and they go to the
   admin queue if the data is missing or contradicts itself.
4. **Cool-down.** Stewards often hand out penalties after the flag. A race isn't settled until
   **3 hours after the session ends** and both sources show the same classification.
5. **Settle → publish.** Every question settled or void → points published, receipts made.
6. **Audit trail.** Every answer stores its source, the raw values used and the time.

### 7.3 Corrections
- Scores are always recomputed from picks + results, so rescoring is always safe.
- If the official result changes within **7 days** (a later penalty, a disqualification), the
  whole card is rescored and affected players get a "Score corrected" notice. After 7 days results
  are final.

### 7.4 Admin-confirm questions
Driver of the Day, and the first retirement when it happens on lap 1. The admin screen shows the
answer the reader found and the evidence side by side, so it's one tap.

## 8. Autopilot (from BOOKED IT)
- **Calendar** from Jolpica: every weekend and session time, including sprint weekends.
- **Entry list**: the season's drivers, updated when a substitute is announced.
- **Card builder**: makes the Weekend Card automatically on the Monday of race week. Qualifying,
  race and weekend questions come from fixed templates. Teammate battles rotate through the grid.
  "Will X reach Q3?"-style questions pick drivers close to the cut-off (using recent results).
- **Reminders**: "Parc Fermé in 1 hour — 3 picks to go" (only if you haven't confirmed).
- **Grid's set**: when qualifying (or Sprint Qualifying) is settled, a spoiler-free nudge to check
  the next section's picks.
- **Settling** runs every 15 minutes, with a health check like BOOKED IT's `doctor.sql`.

## 9. OUTSIDE LINE (daily trivia, from DEEP CUT)

### 9.1 The game
- **Seven "name one…" questions a day**, easy to hard, e.g.:
  - "Name a driver who has won the Monaco Grand Prix."
  - "Name a team that has scored a 1–2 finish since 2010."
  - "Name a driver who started a race from pole for Williams."
- Same rules as DEEP CUT:
  - Any correct answer counts. The fewer players give the same correct answer, the more it's
    worth (10–100 points).
  - One daily **bonus question** is worth double.
  - Points are recalculated across the whole day and become final at midnight. They're marked
    provisional until 20 people have answered.
  - Type-a-name picker for drivers and teams. It matches what you type, never ordered by how
    famous someone is.
  - Afterwards, "See all N accepted answers", grouped as **Most said / Found by a few /
    Nobody said**, with how many people said each. Your answer is highlighted.
  - **Weekly league**: best 5 days out of 7, for everyone or per group.
  - Streaks, and yesterday's final score shown at the start of the next day.
- **Better than DEEP CUT:** the accepted answers can be **generated from Jolpica's history**
  (every Monaco winner, every polesitter for a team, and so on). So the question bank is complete
  and checked, rather than typed in by hand.

### 9.2 The animation (replaces the ladder splash)
An original, generic race car (no team liveries, no real circuits, no real drivers' helmets)
on a straight in front of a grandstand. The rarer your answer, the bigger the moment:

| Tier | What happens |
|---|---|
| Common answer | The car flashes across the line. A few camera flashes |
| Solid | A clean pass on the car ahead. The front rows of the grandstand stand up |
| Rare | A DRS-style rear flap opens, sparks come off the floor, a shockwave runs down the straight, half the stand is up |
| Deep | A slow-motion photo finish under the floodlights, whiteout, fan signs ("WOW", "SEND IT", "10/10") |
| The rarest | All of the above, plus the chequered flag and fireworks/confetti |
| Wrong answer | A spin into the gravel, or a puff of engine smoke and the car pulls over. The crowd sits down |

Built the same way as DEEP CUT's `Splash.tsx`: plain Views and Animated, works on web and phones,
no extra libraries, and it respects "Reduce motion" in the device settings.

## 10. How the app should feel

These come from what we built and fixed in BOOKED IT and MATCHDAY. They're requirements, not
nice-to-haves.

- **No unnecessary scrolling.**
  - Each section (Qualifying, Race…) is one compact card that fits on a phone screen.
  - Picking an answer saves it with a tick and slides to the next unanswered question.
  - A finished section folds into a one-line-per-pick summary. Tap a line to change it.
  - Home shows only what matters now: the next lock with a countdown, picks left, the latest
    result (behind Spoiler Shield) and today's OUTSIDE LINE.
- **Animations.**
  - The intro: GRAND P(R)IX → the R is knocked out → GRAND PIX.
  - Confirm picks: the five red lights come on one by one, then all turn **green** ("Picks
    confirmed"), with a button straight on to the next section.
  - Parc Fermé: the five red lights come on and go out ("Lights out").
  - "Picks confirmed" moment, celebrations for a Send It or a Perfect Card, the OUTSIDE LINE car.
  - All of them respect "Reduce motion".
- **Confirmations, in the right places only.**
  - Picking needs no confirmation: one tap saves.
  - **Confirm picks** at the end of a card is the one deliberate step.
  - Anything you can't undo (leaving a group, deleting your account, passing on an OUTSIDE LINE
    question) asks first, always with in-app dialogs, never browser pop-ups.
- **Spoiler Shield** everywhere results could appear: notifications, home, leaderboards, receipts.
- **Haptics** on pick, confirm and reveal (phones only).
- Accessibility from day one: readable contrast in light and dark mode, labelled controls,
  proper tabs (the MATCHDAY accessibility pass).

## 11. Badges (tiered Bronze / Silver / Gold / Hall of Fame)
Perfect Card · Send It · Push Lap Streak · Grand Chelem (pole, win and fastest lap all right in one
weekend) · Podium Prophet (exact podium order) · Head-to-Head · Every Weekend (no weekend missed) ·
Outside Liner (rarest answer of the day) · Trivia Champ (OUTSIDE LINE weekly winner).

## 12. Legal and branding
- Independent name, logo, colours and art. **No F1 logos, team logos, liveries, driver photos,
  helmet designs, circuit maps, footage or music.**
- Drivers, teams and races appear as **plain text** to describe real events.
- "Unofficial fan game. Not affiliated with Formula 1, the FIA or any team" in the app, the
  store listing and the footer.
- "F1" and "Formula 1" stay out of the app name, icon and store title.
- **Free to play. No betting, no paid entry, no prizes.**
- Get a short legal review before launch.

## 13. MVP scope
**In:** accounts (same as BOOKED IT: username + password, Google) · groups and invites ·
Weekend Cards with every question in §4.1–4.3 · Parc Fermé locking · reveal · Bold Call and Push
Lap scoring · leaderboards · receipts · Spoiler Shield · Autopilot · admin queue · championship
futures · OUTSIDE LINE with its weekly league · badges · head-to-heads.

**Later:** group-written custom questions · in-race live questions · other series (F2, IndyCar,
MotoGP).

**Target:** have it working for **pre-season testing**, so the championship futures are open
before the first race. The 2027 season has 24 rounds and 10 sprint weekends. It opens with the
Bahrain Grand Prix (12–14 March 2027), which is also the first sprint of the year.

## 14. Tech plan
- Same stack as BOOKED IT: Expo + React Native Web + TypeScript, Supabase (Postgres, Row Level
  Security, Auth, Edge Functions, cron), Netlify for the web app.
- **Copy BOOKED IT's game engine** (`supabase/functions/_shared/game/`): `scoring.ts` (Bold Call,
  Lock → Push Lap, early bonus, tie-breaks), `lock.ts`, `consensus.ts`, `settle.ts`, `cardPlan.ts`.
  Replace `parser.ts` (reading articles) with a reader for the two data APIs.
- **Copy DEEP CUT** (`src/deepcut/`) as `src/outsideline/`, with a new `Splash.tsx` (the car).
- Copy the UI pieces we already made: compact sliding cards, Confirm dialog, Celebration, Receipt,
  Intro, the type-a-name picker, the badges.
- New pure, tested functions for each F1 rule: fastest lap ties, "inters/wets used", safety car
  detection, non-finisher count, teammate order with DSQ/DNS.
- Its own Supabase project and its own Netlify site.

## 15. Decisions made
- App: **GRAND PIX**. Logo: **GRAND P(R)IX**. Trivia mode: **OUTSIDE LINE**.
- One Weekend Card per race weekend. Each section locks at its own session start.
- Sections: Qualifying and Race. Sprint weekends add Sprint Qualifying and Sprint as their own
  sections (4 in total).
- One Push Lap per section, so race picks can wait until the grid is known.
- Results settle from timing data (OpenF1 + Jolpica), with a 3-hour cool-down and rescoring for
  official changes within 7 days.
- No practice-session questions.

## 16. Open questions
1. Check OpenF1 and Jolpica field names and terms of use before building the results reader.
