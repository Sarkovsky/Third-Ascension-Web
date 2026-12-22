# CLAUDE.md: Third Ascension: The Long Dark Before the Dawn

Turn-based galactic nation-leadership and trading game (NationStates-style mechanics, original content).
Static ES-module web app, no build step. Owner and designer: Cesar Ian Caermare. This is the only repo
for the game (the old private `third-ascension` repo is retired). Players see "Type I/II/III"; code says `tier`.

## Files
- `web/index.html`, `web/css/app.css`: the game shell and styles (phone bottom tabs, side rail at 1024px and up).
- `web/js/app.js`: every screen, render and event handler (founding, Council, Comms, Market, Build, Fleet, Nation).
- `web/js/engine.js`: rules: dispatch drawing and timer, option costs, perks, linked stats, extractors, plants,
  projects, tiers and rites, fleets, rivals, pacts/federation/subjugation, endgame cycles, save `migrate()`.
- `web/js/content.js`: data: doctrines, homeworlds, founding questions, projects, ships, extractors, plants, rites, lore.
- `web/js/market.js`: market maths (ticks, shocks, slippage, catch-up). `combat.js`: pure battle resolver.
- `web/js/comms.js`: inbox (market briefs, rival news, dispatch hints). `entities.js`: characters and dossier bubbles.
- `web/js/audio.js`: optional ambient pad and UI cues. `cloud.js`: Google sign-in, Firestore saves, shared market,
  localStorage fallback. Loads `firebase-config.js`, else `firebase-applet-config.json` (AI Studio's project).
- `web/data/issues.json`: generated dispatch database (2,394 dispatches). Never edit it by hand.
- `web/guide.html`, `web/css/guide.css`, `docs/GAME_GUIDE.md`: player field manual. `web/assets/`: art.
- `tools/arch.py` (scenario families), `generate_issues.py` (seeded generator, writes issues.json and CSVs),
  `export_spreadsheet.py` (writes `data/dispatches_database.xlsx`). `data/*.csv`: generated copies.
- `server.js`: Express server for AI Studio / Cloud Run; serves `web/` plus the root applet config.
- `firestore.rules`, `security_spec.md`, `firebase.json`, `firebase-blueprint.json`: Firebase rules, spec, setup.
- `android/`: Trusted Web Activity wrapper. `.github/workflows/`: `pages.yml` (deploy `web/`), `android.yml` (APK).

## Key systems: where to look
- Decision costs and locks: `optionCost`, `shortfall`, `emergency`, `decide` in engine.js.
- Dispatch pacing: `rollDispatchMs`, `dispatchCap`, `syncDispatches` (engine). Next dispatch is pre-drawn for hints.
- Economy: `output`, `efficiency`, `gridPower` (extractors), plants/`manufacture`, `incomePerTurn`, `fee`.
- Progress: `tierReady`, `riteFor`, `hasRite`, projects in content.js `PROJECTS`; endgame: `buildLegacyPayload`.
- War: `canLaunch`, `launch`, rivals turn and arrivals in engine; `battle()` in combat.js.
- Saves: engine `migrate()` upgrades old saves. Keep localStorage key `ta.nation.v1` and Firestore field names.

## Test
- Run: `npm start` (Express on :3000) or `cd web && python3 -m http.server 8000`. Needs a server (data via fetch).
- Lint: `npm run lint` (node --check on every JS file, eslint on firestore.rules).
- Playtest headlessly with Playwright at 390x844, 820x1180 and 1440x900: found a nation, answer dispatches,
  build, trade, attack; check for page errors and that `document.documentElement.scrollWidth` equals the width.
- Without Firebase reachable the game must fall back to guest mode with no errors besides blocked SDK loads.
- After generator changes: rerun `python3 tools/generate_issues.py` and confirm counts in the output.

## Publish
- Push to `main`: `pages.yml` deploys `web/` to GitHub Pages (repo is public).
- Firestore rules: `firebase deploy --only firestore:rules`. Keep `security_spec.md` in step with the rules.
- AI Studio also syncs to this repo: pull the latest commit into AI Studio before editing there, or it may
  restore deleted files or conflict. Edit in one place at a time.
- Commit as the owner's GitHub identity; small, descriptive commits (`feat:`, `fix:`, `chore:`).

## Design rules
- All text, names, dispatches and art are original. Never copy NationStates text, names or the 27 category names.
- Lumen is in-game only: never buyable, sellable or cashable. Monetisation is cosmetic only (city/leader skins).
- Every decision moves resources; unaffordable options lock; if none is affordable, the pick is an emergency decree.
- Resources must matter for both ascension (rites, AP funding) and war (ship costs, He-3 fuel).
- Stats resist extremes (`dim`) and pull on each other; no single dominant strategy.
- Advisors (direction only) are the default hint mode; exact numbers stay an opt-in setting.
- Comms never asks for a decision; hints must describe the dispatch that actually comes next.
- `combat.js` stays pure and deterministic for a given rng, so it can move to Cloud Functions unchanged.
- Mobile first; every screen must work at phone, tablet and PC widths with 44px touch targets.
- No build step or framework; Firebase SDK loads from gstatic only when a config exists. Escape all text.
- Add dispatch content in `tools/arch.py`, then regenerate; never hand-edit generated data.

## Next 5 tasks
1. Server authority: move turns, trades, market ticks and battles into Cloud Functions (Blaze plan) and make
   nation docs read-only to clients. Required before player-versus-player and before selling skins.
2. Player-versus-player Gate Conflicts: `attacks` collection with arrival times, a scheduled resolver using
   `combat.js`, battle reports per player, compacts (alliances of up to 5), real-time protection windows.
3. Balance harness: a Node script that simulates hundreds of turns per doctrine (sensible bot) and reports
   tier timing, resource flows, lock rate and rival pressure; tune costs, rites, timer and rival growth from it.
4. Split `app.js` and `engine.js` (over 1,000 lines each) into per-screen and per-system modules, and add
   unit tests for engine, market and combat.
5. Android release: point `gameHost` at a stable domain (it still targets an AI Studio preview URL), add
   the signing key to `assetlinks.json`, and build a signed release APK.
