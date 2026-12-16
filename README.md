# Third Ascension: The Long Dark Before the Dawn

A turn-based galactic nation-leadership game. Earth and every Earth-like world have run out of energy. You lead one civilization of the Accord of Embers up the ladder of energy, from Tier I (Planetary) to Tier III (Galactic) and finally the Third Ascension, a Type III civilization. Every decision moves your people, and every decision moves the market.

Game design and setting by Cesar Ian Caermare.

## What's in the game

- **Founding:** pick one of four doctrines (the Vigil, Forge, Commons or Wayfare), a homeworld that produces one commodity every turn, and answers to three founding questions. Your doctrine drifts as your stats change, and the centre of the grid is the Concord.
- **2,394 dispatches with 7,224 options.** Dispatches replenish on a randomized interval of 30 minutes to 1h 30m (stored cap scales by Type: 5 in Type I, 10 in Type II, 15 in Type III; Beta bypass available in Settings). Each option changes Economy, Civil Freedom, Political Freedom, Energy Output, Lumen Income, Stability and Ascension Points, can move a commodity's price, and may queue a follow-up.
- **Advisors, Guardrails & Audio:** by default each option shows the direction of its biggest effects and which advisor backs it (Treasurer, Speaker, Marshal). **Decision Guardrails** warn before risky decisions, a collapsible **Status Digest** highlights key market/grid items, and **Ambient Space Audio** offers an optional space synth pad and UI cues.
- **Non-linear progress & Horizon Works:** each Type needs Ascension Points *and* two working projects chosen from that stage (energy, trade, industry, or military). Riots and sieges can damage projects, and they stay out of action until repaired. Completing the Third Ascension opens **Extragalactic Horizon Works**, **Long Dawn Crises** on the Council banner, and **Seed Expeditions** (new cycles with persistent **Legacy Boons**, optional **Cycle Focus** challenges, and a **Hall of Ages** record).
- **Resources on every decision:** each response costs or pays Lumen and commodities, shown on the option. A response you can't afford is locked. If you can't afford any of them, the one you choose goes through as an emergency decree that costs Stability and Political Freedom. Doctrines start with 1,200 to 1,400 Lumen and a stock of their own commodity.
- **Resource farming & industrial metallurgy:** build and upgrade extractors (Helium-3 Scoops, Dark-Matter Shafts, Alloy Foundries, Antimatter Refineries) and refine raw materials in Metallurgy & Industrial Plants into Cryo-Superconductors, Phase-Locked Cores, Antimatter Drives, and Astral Meta-Alloys, with a **Rite Stockpile Lock** that keeps auto-run plants from spending Ascension Rite reserves.
- **Resources for ascension and war:** each stage's ascension rite consumes a stockpile of raw and manufactured commodities. Funding Ascension Points burns Antimatter, ships cost Alloys and Antimatter, and fleets burn Helium-3 fuel every turn. Out of fuel, they fight at three-quarters strength.
- **Comms inbox:** messages that never need an answer. They include Exchange market briefs (buy, sell, hold or wait), news about rival factions, warnings of fleets massing, treasury reports, and intelligence hints about the next dispatch and the resources it may need.
- **Plays on any screen:** a bottom tab bar on phones, a wider layout on tablets, and on PC a side rail with a two-column council (dispatch plus Comms and store calls).
- **Lattice market:** 4 raw commodities and 4 manufactured products. Includes price charts, a portfolio with profit and loss, one-tap **Sell Surplus Products** above Rite reserves, slippage on big orders, random events, and prices that dispatches and blockades can move.
- **Gate Conflicts & Accord Diplomacy:** Raiders, Lancers and Dreadnoughts in a counter triangle. You can raid, blockade or besiege rival nations, shield loot with Raid Vaults, sign 10-turn Non-Aggression Pacts, and in Type III+ Federate peaceful neighbors (who also convene periodic **Accord Summits**) or Subjugate weaker rivals. Six computer rivals per game grow within capped bounds and raid after turn 15.
- **Accounts and saves:** Google sign-in, nations saved in Firestore and one shared market. Without Firebase it runs in guest mode, with saves on the device.

See [`docs/GAME_GUIDE.md`](docs/GAME_GUIDE.md) for the spoiler-free player reference guide and basic walkthrough (civilization types, classes, resources, dispatches, trading, projects, and fleets).

Lumen is an in-game currency only. It can't be bought, sold or cashed out.

## Project layout

```
web/                     the game (static files, no build step)
  index.html, css/, icons/, manifest.webmanifest
  js/app.js              screens and controls
  js/engine.js           rules: drawing dispatches, perks, income, tiers, doctrine drift
  js/market.js           market maths (ticks, shocks, slippage)
  js/combat.js           battle resolution (pure, reusable in Cloud Functions)
  js/comms.js            in-game messages: market briefs, rival news, dispatch hints
  js/cloud.js            Firebase auth + Firestore, with a localStorage fallback
  js/content.js          doctrines, homeworlds, projects, ships, commodities, lore
  js/firebase-config.js  paste your Firebase config here
  data/issues.json       the dispatch database the game loads
data/issues.csv, data/options.csv   the same database as spreadsheets
tools/                   generator for the dispatch database (seeded, reproducible)
firestore.rules, firebase.json      Firebase setup
android/                 Android app (Trusted Web Activity)
.github/workflows/       GitHub Pages deploy and Android APK build
```

## Play it locally

The game loads its data with `fetch`, so it needs a local web server rather than opening the file directly:

```bash
cd web
python3 -m http.server 8000
# open http://localhost:8000
```

## Turn on Google sign-in and the shared market (Firebase)

1. Go to the Firebase console and **add a project**.
2. **Build > Authentication > Get started**, open **Sign-in method** and enable **Google**.
3. **Build > Firestore Database > Create database** in production mode. Pick a location near your players, because it can't be changed later.
4. **Project settings > Your apps > Web app (</>)**: register an app and copy the `firebaseConfig` object into `web/js/firebase-config.js`.
5. **Authentication > Settings > Authorized domains**: add the domain you deploy to, such as `yourname.github.io`.
6. Deploy the security rules and, if you want, the hosting:
   ```bash
   npm install -g firebase-tools
   firebase login
   cp .firebaserc.example .firebaserc   # put your project ID in it
   firebase deploy --only firestore:rules
   firebase deploy --only hosting        # optional: serves web/ at your-project.web.app
   ```

The free Spark plan covers this setup: Auth, Firestore and Hosting, with no Cloud Functions. Each turn writes one small document, and each trade runs one transaction on the market document.

**Before the game has real stakes:** the shared market is written directly by players' browsers, under rules that check its shape. A determined cheater could still post fake prices. The fix is to move trades and market ticks into Cloud Functions, which needs the pay-as-you-go Blaze plan. Do this before selling city or leader skins.

## Deploy the web game

- **GitHub Pages:** push to `main`, then in the repo's **Settings > Pages** set the source to **GitHub Actions**. The `pages.yml` workflow publishes `web/`.
- **Firebase Hosting:** run `firebase deploy --only hosting` (see above).

## Android app

`android/` is a Trusted Web Activity. It opens the hosted game full-screen in Chrome, so Google sign-in works the same way it does on the web.

1. Deploy the web game first, preferably to Firebase Hosting (`your-project.web.app`).
2. In `android/app/build.gradle.kts`, set `gameHost` to that domain.
3. Build: open `android/` in Android Studio, or push to GitHub and download the APK from the **Build Android APK** workflow run.
4. For a true full-screen app with no address bar, put your signing key's SHA-256 fingerprint in `web/.well-known/assetlinks.json` and redeploy the web game. On GitHub Pages this only works from a user site (`yourname.github.io`), not from a project page.

## Regenerate the dispatch database

```bash
python3 tools/generate_issues.py
```

The generator is seeded, so it rebuilds the same 2,394 dispatches every time. To add content, add scenario families to `tools/arch.py` and run it again.

## Credits

The game's mechanics are inspired by NationStates by Max Barry. Its text, setting, characters, dispatches and code are original, and nothing was copied from NationStates.

Copyright © 2026 Cesar Ian Caermare. All rights reserved.
