# BHAD-ASS! The Ultimate Office Stress Buster

Team Falconrise's browser mini-game for RU Carnival 2026. Each customer enters
their name, gets a ₹100 wallet (₹10 per shot, so 10 shots), picks a target and
splats them while they walk around the stall. Every hit unlocks that person's
"Trendy Deal" catchphrase, and the customer can pick someone new after each
hit. Zero hits in 10 shots means GAME OVER. Pressing EXIT shows the farewell
screen and gets the game ready for the next customer.

Built with React 18, TypeScript, Vite, Tailwind 4 and Phaser 3, plus an
optional Express backend. No paid dependencies.

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173 - the game works fully on its own
```

Optional backend (mock masks and memes, shared leaderboard):

```bash
cp .env.example .env # set VITE_ENABLE_BACKEND=true
npm run server       # http://localhost:3001 (Vite proxies /api to it)
npm run dev
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check, then a production build into `dist/` |
| `npm run build:check` | Build, then scan `dist/` for leaked secrets |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run server` | Start the backend (`server/index.js`) |
| `npm test` | Run the Vitest suite (62 tests) |
| `npm run typecheck` | `tsc --noEmit` |

Needs Node 20 or newer (Tailwind 4 requires it).

---

## Deployment

### Option A: static only (simplest)
`npm run build`, then upload `dist/` to any static host (SharePoint page
embed, Azure Static Web Apps, an internal web server). `base: './'` means it
works from a sub-folder. You get built-in memes, no masks and a leaderboard
that stays on each device.

Set `VITE_PUBLIC_GAME_URL` before building so the QR code and share links
point to the real address.

### Option B: frontend and backend together (Azure App Service)
1. Build with `VITE_ENABLE_BACKEND=true` (leave `VITE_API_BASE_URL` empty).
2. Deploy the whole project to a Node App Service. The start command is
   `npm run server`, with `SERVE_STATIC=true` and `NODE_ENV=production`.
3. Turn on **App Service Authentication** with Microsoft Entra ID, set to
   require sign-in, and set `AUTH_MODE=easyauth`.
4. Set a random `SESSION_SECRET` (at least 32 characters). Set
   `LEADERBOARD_FILE` to a path under `/home` if scores should survive restarts.
5. For SharePoint masks and memes, follow [docs/SHAREPOINT.md](docs/SHAREPOINT.md).

Do **not** put `NODE_ENV` in `.env`: Vite reads it, and a `development` value
makes it bundle the slow development build of React. Set `NODE_ENV=production`
in the host's settings instead.

In production with `AUTH_MODE=none`, the server refuses to serve masks, memes
or the shared leaderboard. That is deliberate.

---

## Admin panel (who played)

A small **🔒 ADMIN** button sits at the bottom-left of the title screen. It asks
for a password and then shows a live table of every play: time, player name,
starting target, status (playing / done / GAME OVER / left early), score, hits
and accuracy. It also shows totals (players, top score, shots taken, ₹
collected) and has a **Download CSV** button. The table refreshes every 10
seconds.

It also ranks targets: **🎯 Most targeted** (hits taken, rounds in the hot
seat, how many different players hit them) and **⚔️ Who targets whom** (the
player → target pairs with the most hits). Each row shows hits per target, and
Stress Buster rounds show the custom name and the anger words.

## Stress Buster (custom target)

In setup (the **✍️ STRESS BUSTER** tab) or in the "Who's next?" picker after a
hit, a player can type any name and up to three lines of anger words (60
characters each). The words pop up every time that target is hit. Common
abuses in English and Hinglish are refused with "Keep it office-safe!". The
custom target is cleared on **Next customer**.

**Shared with everyone:** the box "Add to the Trendy list for everyone" is
ticked by default. A shared buster appears in the Trendy Deals list (marked
✍️ NEW) for every player, who can pick it and see its anger words. The same
name shared twice becomes one entry with the new lines added (up to 6). The
server checks the words again before sharing. Other players never see who made
it; the admin panel does, and has a 🗑️ button to remove any buster for
everyone. Shared busters are saved to `BUSTERS_FILE`, or to `busters.json`
next to `PLAYS_FILE` if only that is set. Without either, they reset when the
server restarts.

- It needs the backend (for example the Railway deployment). With static
  hosting only, the panel says the server can't be reached.
- Set `ADMIN_PASSWORD` on the server. The password is checked by the server
  and never appears in the game's code. If it isn't set, the panel stays off.
- Wrong passwords are rate-limited.
- To keep the list across restarts, set `PLAYS_FILE` to a file on a
  persistent volume (on Railway, add a volume mounted at `/data` and set
  `PLAYS_FILE=/data/plays.json`). Without it the list resets when the server
  restarts or redeploys.
- Player names are stored on the server, so only share the admin password
  with organisers.

## Hosting on Railway

1. Create a project, then deploy this folder: either from a private GitHub
   repo, or with the Railway CLI (`railway up`).
2. Add these variables: `SERVE_STATIC=true`, `SESSION_SECRET=<40+ random
   characters>`, `ADMIN_PASSWORD=<your password>`. Optionally add
   `PLAYS_FILE=/data/plays.json` together with a volume mounted at `/data`.
   Do **not** set `NODE_ENV`.
3. Under Settings → Networking, click **Generate Domain**. Then set
   `VITE_PUBLIC_GAME_URL=https://<that domain>` and redeploy.
4. Railway runs `npm run build` and `npm start` automatically.

## Where to change things

| What | File |
|---|---|
| **Trendy Deals: people and their catchphrases** | `src/config/trendyDeals.ts` → `TRENDY_DEALS` |
| **Exit screen text** | `src/config/trendyDeals.ts` → `EXIT_SCREEN` |
| Wallet (₹100, ₹10 per shot), auto-pick timer | `src/config/gameConfig.ts` → `CARNIVAL_CONFIG.wallet`, `chooseTargetSeconds` |
| Real recordings for hit sounds (moo, cluck, splat) | put files in `public/sounds/`, list them in `HIT_SOUND_FILES` in `src/config/gameConfig.ts` |
| Stall location, charges, prizes, timings, event day, share URL | `src/config/gameConfig.ts` → `CARNIVAL_CONFIG` |
| The five targets (names, colours, outfits, hair, quirks; the 5th is shown as "Gandhi") | `src/config/gameConfig.ts` → `CHARACTERS` |
| Difficulty levels, scoring values, rare-event chances | `src/config/gameConfig.ts` |
| Throwables (order, speed, effects) | `src/config/gameConfig.ts` → `WEAPONS`, `WEAPON_ORDER` |
| Taunts, captions, falcon lines (Hinglish, English, Hindi) | `src/config/comedyBank.ts` |
| Built-in memes | `src/services/assetProvider/LocalAssetProvider.ts` |
| SharePoint memes and masks | the manifests, see [docs/SHAREPOINT.md](docs/SHAREPOINT.md) |
| Carnival date in the calendar file | `src/utils/calendar.ts` |

**Stall details are blank on purpose.** `stallLocation`, `prizeInfo` and
`eventTimings` are empty strings, and the results screen hides any field that
is empty. `participationCharges` is set to "₹100 for 10 shots (₹10 per shot)". Fill them in once they are
confirmed. The game does not invent them.

---

## What is done, what is a placeholder, what needs permissions

### Fully implemented
- Customer flow: name entry, ₹100 wallet shown in the HUD (₹10 per shot), EXIT
  to the farewell screen ("Jaao Khud ki bhi Marketing Kr lo Hmaara to ho gya"),
  then NEXT CUSTOMER clears the name.
- Trendy Deals: the five defaults plus everyone in `trendyDeals.ts` can be
  picked. On each hit their catchphrase shows in a speech bubble and a banner.
  After each hit the customer can pick a new person, keep the same one, or
  let the timer pick a random default after 8 seconds.
- The target keeps walking the whole round. Hitting is deliberately easy on
  the default difficulty: low dodge chance, at most one dodge in a row, bigger
  hit zones, and a landing marker on the aim line.
- Zero hits in all 10 shots shows GAME OVER, with a sad trombone.
- Hit sounds: egg plays a real hen recording and mud a real cow moo
  (public domain / CC0, see `public/sounds/CREDITS.md`). Tomato "pachh pachh"
  and the cow dung fart are synthesised. More recordings can be added in
  `HIT_SOUND_FILES`.
- Intro (skippable), chit-bowl random pick using `crypto`, "choose my target",
  one free reshuffle.
- Five targets with distinct looks, nine expressions, idle quirks, dodges,
  per-weapon reactions and splats that follow the head.
- Nine throwables (cow dung and mud included). Drag-to-throw slingshot, click-to-aim and keyboard modes.
  Pseudo-3D flight with real hit zones (head, chest, body), short throws and
  throws blocked by the counter.
- Fair dodging that ramps up through the round: a pity rule after 2 misses, a
  cap on dodges in a row, a maximum dodge chance, and no dodging throws that
  would miss anyway.
- Scoring, combos, golden tomato, stress meter, deadline mode, four rare
  events, three difficulties (Corporate Survivor is the default).
- Meme engine with global and per-meme cooldowns, priorities and no repeats.
  Seven presentation styles, and a fallback when a file is broken.
- Falcon mascots with commentary, scorecards and moods.
- Results: achievement tier, stats, personal best, friend-challenge
  comparison, a 1080×1350 share card with a QR code, a calendar (.ics) file and
  a carnival invite.
- Synthesised sound and music, with no audio before the first tap.
  Settings: reduced motion, lite quality, language, aim mode, volume.
- Accessibility: keyboard play (arrows, Space/Enter, 1-9, P/Esc),
  screen-reader labels, an ARIA combobox for the mask search, reduced motion,
  zoom allowed, auto-pause when the tab is hidden.
- Backend: signed short-lived asset URLs, rate limiting, security headers,
  logs without query strings, and a shared leaderboard that replays every
  throw to check the score.

### Placeholders / needs real content
- Stall location, charges, prizes and timings: blank until confirmed.
- Memes are built-in comic cards until real, licensed memes are added through
  the manifest.
- Demo masks are clearly fictional and appear only in development (or with
  `VITE_DEMO_MASKS=true`).
- `VITE_PUBLIC_GAME_URL`: without it, the QR code and share links point at
  whatever address the page is opened from.

### Needs IT permissions (written but untested)
- SharePoint / Microsoft Graph access (`Sites.Selected` on one site) for
  approved masks and memes.
- Entra ID sign-in through App Service Easy Auth.
- Neither has been run against a real tenant yet. See the go-live checklist
  in [docs/SHAREPOINT.md](docs/SHAREPOINT.md).

---

## Privacy and safety rules (enforced in code)
- No credentials or tokens in the frontend. `npm run check:secrets` checks the build.
- Masks only for employees whose manifest entry is `approved` and `enabled`.
  No photo uploads. Search needs 2+ characters and returns at most 8 results.
- The target's name or photo never appears on the share card or leaderboard.
  Leaderboard nicknames are sanitised.
- If SharePoint fails, memes fall back to the built-in set and masks switch off.
  The game never shows mock people in their place.

---

## Testing

Automated: `npm test` covers scoring (including 500 random rounds checked
against the server's replay), ballistics and hit zones, dodge fairness, meme
cooldowns, mask filtering and fallbacks, config and share links, and the
server routes (auth, signing, consent filtering, leaderboard anti-cheat).

**Manual playtest (not yet done: no browser was available while building).**
Check these on a laptop and on a phone:

| # | Scenario | Expected |
|---|---|---|
| 1 | First load | Intro plays, Skip works, no sound until the first tap |
| 2 | Chit pick | A random target each time; the reshuffle works once, then is disabled |
| 3 | Choose my target | All five names are listed exactly: Saurav, Prakhar, Paramdeep, Rajat, Anubhav |
| 4 | Drag throw | Aim preview shows; a weak drag falls short; a low throw hits the counter |
| 5 | Head / chest / body hits | Different points and reactions; the splat sticks to the head as it moves |
| 6 | Each of the 9 throwables | Its own texture, flight, impact effect and sound |
| 7 | Dodging | Rare at first, more often near the end, never more than the cap in a row |
| 8 | Two misses in a row | The next good throw is not dodged |
| 9 | Combo of 3 | Combo bonus plus a golden tomato is earned; a golden hit doubles the points |
| 10 | Stress meter | Drops with each hit, shown in the HUD |
| 11 | Memes | Show at key moments, never pile up, and none repeats back to back |
| 12 | Rare events | Each appears at most once per round |
| 13 | Last throw | Deadline vignette and alert |
| 14 | Pause (P/Esc, button, tab switch) | Everything freezes and resumes cleanly |
| 15 | Keyboard only | Full round playable with arrows, Space, 1-9 |
| 16 | Click-to-aim mode | A click throws towards the point |
| 17 | Reduced motion | No shake or flashing; the game is still playable |
| 18 | Lite quality | Fewer particles; smooth on a low-end phone |
| 19 | Language switch | Hinglish / English / Hindi captions change |
| 20 | Results | Tier, stats and personal best are correct; the challenge link compares scores |
| 21 | Share card | Downloads and shares; QR scans; no target name or photo on it |
| 22 | Carnival invite | .ics opens in a calendar; blank stall fields are hidden |
| 23 | Leaderboard | Local always works; shared leaderboard only with the backend; nicknames are cleaned |
| 24 | Backend down | The game still plays with built-in memes; masks are hidden |
| 25 | Phone, portrait and landscape | Layout fits, touch drag works, the page does not scroll while aiming |
| 26 | Name entry | Can't continue with an empty name; the falcons greet you by name; the HUD shows "<NAME>'S WALLET" |
| 27 | Wallet | Starts at ₹100 and drops ₹10 with a coin sound on every shot |
| 28 | Trendy Deal on hit | The right catchphrase for the person hit (e.g. Saurav: "Miracle Miracle") |
| 29 | Pick a new target after a hit | Keep, Surprise me, picking from the list and the 8 s auto-pick all work |
| 30 | Cow dung / mud / egg / tomato hits | Fart / cow moo / hen cluck / "pachh pachh" sounds play |
| 31 | 10 misses | GAME OVER in the stall and on the results screen |
| 32 | EXIT, then NEXT CUSTOMER | Farewell screen, then the title screen with the name cleared |

---

## Project layout

```
src/
  config/        game settings, characters, carnival details, jokes
  game/          Phaser: scene, characters, falcons, physics, effects, systems
  components/    React screens (intro, setup, game HUD, results, settings)
  services/      assets (local / SharePoint), memes, audio, leaderboard, share card
  utils/         secure random, calendar
server/          Express backend: auth, signed URLs, Graph, leaderboard
  mock/          local stand-in for the SharePoint folder
docs/            SharePoint guide and manifest examples
tests/           Vitest suites
```
