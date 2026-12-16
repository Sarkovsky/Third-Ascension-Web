# Third Ascension — Game Documentation & Basic Walkthrough

**Third Ascension: The Long Dark Before the Dawn** is a galactic civilization-leadership and resource-strategy game. You guide a fledgling polity from a single depleted world across stellar and galactic energy tiers toward the Third Ascension.

> **Spoiler Policy:** This guide covers civilization types, classes, resources, buildings, dispatches, market rules, and a basic getting-started walkthrough. Deeper late-game dynamics, hidden thresholds, story chains, and optimal strategies are left for players and content creators to discover.

---

## 1. Basic Walkthrough (Getting Started)

1. **Enter the Accord:** From the title screen, choose **New civilization** (or sign in with Google if you want cloud saves and access to the shared market).
2. **Choose Your Doctrine:** Select one of four founding doctrines on the two-axis grid (**Hub / Web** and **Stewardship / Expansion**) and name your civilization.
3. **Choose Your Homeworld & Founding Answers:** Pick a starting world (each grants a small stat bonus and produces one raw commodity every turn) and answer three founding questions that shape your opening stats.
4. **Answer Your First Dispatch:** You open on the **Council** tab. Read the situation, inspect your options and resource costs, and pick a response. Each choice advances the turn, updates your nation and the market, and triggers your **Comms** wire.
5. **Manage Between Turns:** One new dispatch arrives every **30 minutes to 1h 30m** (stored cap scales by Type: **5** in Type I, **10** in Type II, **15** in Type III; a **Beta bypass** toggle is available in **Nation → Settings** if you want to play continuously). Between dispatches, use the other tabs:
   - **Comms:** Read market calls, intelligence whispers, rival activity, and treasury summaries.
   - **Market:** Trade raw commodities and refined products on the Lattice exchange.
   - **Build:** Construct Extractors, Metallurgy & Industrial Plants, and multi-turn Projects.
   - **Fleet:** Commission warships and plan defense or expeditions once a Naval Yard is built.
   - **Nation:** Inspect your doctrine compass, stats, Stellar Dossier, chronicle, and settings.

---

## 2. Civilization Types (The Energy Ladder)

Progress is measured along the Kardashev-inspired energy ladder. Advancing a stage opens larger dispatches, higher-tier industrial plants, expanded extractor slots, and stronger projects.

| Stage | Name | Subtitle | Ascension Points Needed | Projects Needed |
| --- | --- | --- | --- | --- |
| **Type I** | Type I | Planetary | Starting stage (0 AP) | — |
| **Type II** | Type II | Stellar | 300 AP *(255 AP for The Forge)* | 2 working Type I projects |
| **Type III** | Type III | Galactic | 1,200 AP | 2 working Type II projects |
| **Endgame** | Third Ascension | Galaxy | 3,000 AP | 2 working Type III projects |

Advancing to **Type II**, **Type III**, and **Third Ascension** also requires completing an **Ascension Rite**, which consumes a stockpile of raw and manufactured commodities shown in **Build → Projects**.

---

## 3. Civilization Classes (Doctrines & Homeworlds)

### Doctrines
Your civilization's doctrine sits on two axes:
- **Governance Axis:** **Hub** (centralized authority) vs. **Web** (distributed freedoms).
- **Priority Axis:** **Stewardship** (stability and reserve preservation) vs. **Expansion** (growth and output).

Your doctrine can drift over time if your stats shift into another quadrant (or toward the center).

| Doctrine | Axes | Home Specialty | Starting Resources | Perk | Weakness |
| --- | --- | --- | --- | --- | --- |
| **The Vigil** | Hub · Stewardship | Helium-3 | 1,250 Lm, 18 He-3, 6 DM Ore, 8 Alloys, 4 Antimatter | **Reserve Doctrine:** Energy losses hit at half strength. | **Slow Climb:** Ascension Points gain 20% slower. |
| **The Forge** | Hub · Expansion | Stellar-Grade Alloys | 1,300 Lm, 8 He-3, 6 DM Ore, 20 Alloys, 4 Antimatter | **Great Work:** Megastructures cost 20% less Lumen and Type II unlocks 15% sooner. *(Also discounts Dreadnought Lumen cost by 20%.)* | **Brittle Order:** Stability losses hit 25% harder. |
| **The Commons** | Web · Stewardship | Antimatter Cells | 1,200 Lm, 8 He-3, 6 DM Ore, 8 Alloys, 15 Antimatter | **Commons Dividend:** Reforms that widen freedom give +2 Stability; Science issues give +3 AP. | **Thin Purse:** Lumen income per turn is 10% lower. |
| **The Wayfare** | Web · Expansion | Dark-Matter Ore | 1,400 Lm, 8 He-3, 16 DM Ore, 6 Alloys, 4 Antimatter | **Open Gates:** Market fees drop to 0.5%; Colonization issues pay a Lumen bonus. *(Also discounts Raider Lumen cost by 20%.)* | **Volatile Order:** Stability swings 30% wider. |
| **The Concord** | Center · Center | — *(emergent)* | — | **Balance:** Balanced middle path when both axes stay near center. | None |

### Homeworlds
Your chosen homeworld adds a starting bonus and gives your extractors of that resource a **+50% homeworld production bonus**.

| Homeworld | Primary Resource | Starting Bonus |
| --- | --- | --- |
| **Gas-Giant Moon** | Helium-3 (`He-3`) | +5 Energy Output |
| **Shattered Belt** | Dark-Matter Ore (`DM Ore`) | +5 Economy |
| **Forge Ring** | Stellar-Grade Alloys (`Alloys`) | +5 Stability |
| **Refinery Moon** | Antimatter Cells (`Antimatter`) | +5 Lumen Income, −3 Stability |

---

## 4. Nation Metrics & Stats

The HUD and Nation screen track six core stats (each on a **0–100** scale), plus **Ascension Points (AP)** and **Treasury (Lumen)**:

- **Economy:** Overall industrial and commercial strength; influences stability equilibrium.
- **Civil Freedom:** Personal liberties, press openness, and citizen autonomy.
- **Political Freedom:** Institutional pluralism, participation, and limits on executive decree.
- **Energy Output:** Powers your resource Extractors (1 unit of grid power per 4 Energy Output) and generates passive Ascension Points each turn.
- **Lumen Income:** Drives your recurring Lumen revenue per turn.
- **Stability:** Public order and cohesion; affects fleet morale and guards against internal collapse.
- **Ascension Points (AP):** Cumulative measure of advancement along the Energy Ladder.

*As civilizations grow into the late mid-game and late game, additional institutional health metrics emerge on the HUD and Nation screen.*

---

## 5. Resources, Extractors & Industrial Metallurgy

**Lumen (Lm)** is the energy-backed currency of the Lattice (strictly an in-game currency). All other physical stockpiles fall into two tiers: **Raw Commodities** and **Manufactured Products**.

### Raw Commodities (Harvested by Extractors)
Extractors are built in **Build → Extractors** (up to **4 sites at Type I**, **6 at Type II**, **8 at Type III**; max level **5** per site). Every extractor level requires 1 unit of Energy grid power to run at 100% efficiency.

| Resource | Short Name | Base Value | Extractor | Base Build Cost | Primary Uses |
| --- | --- | --- | --- | --- | --- |
| **Helium-3** | `He-3` | 120 Lm | Helium-3 Scoop | 260 Lm, 2 Alloys | Dispatches, fleet fuel, Cryo/AM Drive crafting, Rites |
| **Dark-Matter Ore** | `DM Ore` | 180 Lm | Dark-Matter Shaft | 320 Lm, 3 Alloys | Dispatches, Phase Cores, Projects, Rites |
| **Stellar-Grade Alloys** | `Alloys` | 90 Lm | Alloy Foundry | 300 Lm, 3 He-3 | Dispatches, ships, extractors, refining, Rites |
| **Antimatter Cells** | `Antimatter` | 260 Lm | Antimatter Refinery | 420 Lm, 4 Alloys, 2 He-3 | Dispatches, high-tier ships, funding AP, refining, Rites |

### Manufactured Products (Refined in Industrial Plants)
Metallurgy & Industrial Plants (**Build → Metallurgy & Industrial Plants**) convert raw materials and Lumen into high-value manufactured goods. Plants can be crafted manually (`×1`, `×5`, `×Max`), toggled to **Auto-run** each turn (up to their facility level in batches), and upgraded up to **Level 5** to lower processing fees and boost recovery yield. Enable the **Rite Stockpile Lock** (on by default) so auto-run facilities automatically pause before consuming materials reserved for your next Ascension Rite.

| Product | Short Name | Base Value | Unlocks | Facility | Build Cost | Recipe (per unit) |
| --- | --- | --- | --- | --- | --- | --- |
| **Cryo-Superconductors** | `Cryo-Cond` | 460 Lm | Type I | Cryo-Metallurgy Foundry | 550 Lm, 6 Alloys, 4 He-3 | 2 Alloys + 1 He-3 + 40 Lm |
| **Phase-Locked Cores** | `Phase Cores` | 720 Lm | Type I | Phase Containment Forge | 750 Lm, 8 Alloys, 4 DM Ore | 2 Alloys + 2 DM Ore + 60 Lm |
| **Antimatter Drives** | `AM Drives` | 1,080 Lm | Type II | Antimatter Propulsion Works | 1,600 Lm, 14 Alloys, 4 Antimatter, 2 Cryo-Cond | 3 Alloys + 2 Antimatter + 1 He-3 + 80 Lm |
| **Astral Meta-Alloys** | `Meta-Alloys` | 1,650 Lm | Type II | Transmutation Crucible | 2,400 Lm, 3 Cryo-Cond, 2 Phase Cores, 4 Antimatter | 1 Cryo-Cond + 1 Phase Core + 1 Antimatter + 90 Lm |

---

## 6. Dispatches & Advisors

- **Cadence:** Dispatches replenish on a variable interval of **30 minutes to 1h 30m**, storing up to **5** in Type I, **10** in Type II, and **15** in Type III. A **Beta bypass** option in **Nation → Settings** removes the timer for continuous playtesting.
- **Options & Costs:** Each dispatch presents 3–4 policy responses. Every option lists its upfront Lumen and/or commodity cost (or payout). Options you cannot pay for are locked.
- **Emergency Decrees:** If you cannot afford *any* response on the current dispatch, choosing one forces it through as an **Emergency Decree**, spending whatever you hold at a cost to Stability and Political Freedom.
- **Follow-ups:** Certain decisions queue follow-up dispatches turns later (marked with the **Follow-up** tag when they arrive).
- **Dispatch Categories:** Dispatches cover **Energy**, **Economy**, **Trade**, **Labor**, **Governance**, **Civil Liberties**, **Culture**, **Science**, **Military**, **Security**, **Colonization**, **Society**, **Diplomacy**, **Lattice**, **Metallurgy**, and **Industry**—along with late-stage institutional dispatches that surface as your civilization matures.
- **Advisors & Hint Modes:** By default (**Advisors** mode), each option displays directional arrows (`▲`/`▼`) for its largest stat effects, commodity impact direction, and which Council advisors endorse it (**Treasurer**, **Speaker**, **Marshal**). You can switch to **Exact numbers** or **None** in **Nation → Settings**.
- **Status Digest, Guardrails & Audio:** A dismissible **Status Digest** card surfaces active Exchange Buy/Sell calls, grid efficiency alerts, nearly finished projects, paused auto-run plants, and Rite readiness. **Decision Guardrails** (enabled by default in Settings) warn and require a second tap before confirming high-risk options, and **Ambient Space Audio** adds an optional Web Audio drone and tactile SFX cues.

---

## 7. Trading & The Lattice Market

All **8 commodities and manufactured products** trade on the **Lattice Market**:

- **Live Charts, Portfolio & Quick-Sell Surplus:** View historical price movements, your average cost basis, unrealized P/L, and asset allocation across Lumen and stockpiles. Use **Sell Surplus Products** inside Portfolio to sell manufactured products above your next Ascension Rite reserve in one action.
- **Fees & Slippage:** Standard transaction fee is **2.0%** (lowered to **0.5%** by The Wayfare doctrine, and reduced further by the Gate Exchange project). Larger orders slide the execution price against you—manufactured products have thinner liquidity than raw commodities.
- **Market Movement:** Prices revert gently toward long-run levels over time, move on player trades and random **Lattice Wire** events, and react directly to dispatch outcomes and rival blockades.
- **Local vs. Shared Market:** Guest sessions trade against a local market that ticks each turn and over elapsed time; signed-in accounts share a live synced Lattice market.

---

## 8. Projects & Direct Funding

Only **one project** can be under construction at a time. Projects damaged by unrest or enemy sieges stop providing their modifiers until repaired (at 40% of their Lumen cost).

### Type I — Planetary Projects
| Project | Cost | Time | Effect |
| --- | --- | --- | --- |
| **Orbital Mirror Array** | 1,200 Lm, 15 Alloys | 4 turns | +8 Energy (once), +1 AP/turn |
| **Gate Exchange** | 1,000 Lm, 10 DM Ore | 3 turns | Market fee −0.5%, +1 homeworld production |
| **Metallurgical Guildhouse** | 1,100 Lm, 16 Alloys, 6 He-3 | 3 turns | Manufacturing fees −20%, +1 AP/turn |
| **Naval Yard** | 1,200 Lm, 20 Alloys | 4 turns | Unlocks ship commissioning and fleet missions |
| **Planetary Shield** | 1,400 Lm, 10 Alloys, 6 Antimatter | 4 turns | Fleet defense +30%, Raid Vault protection +45% (70% total) |
| **Deep Archive** | 900 Lm, 8 He-3 | 3 turns | +3 AP/turn |

### Type II — Stellar Projects
| Project | Cost | Time | Effect |
| --- | --- | --- | --- |
| **Stellar Collector Swarm** | 3,000 Lm, 30 Alloys | 6 turns | +12 Energy (once), +4 AP/turn |
| **Antimatter Foundry** | 2,600 Lm, 15 Antimatter | 5 turns | +2 homeworld production, income +15% |
| **Orbital Super-Forge** | 2,800 Lm, 3 Cryo-Cond, 2 Phase Cores | 5 turns | +2 homeworld production, +15% industrial yield, +3 AP/turn |
| **Relay Hub** | 2,300 Lm, 20 DM Ore | 5 turns | Fleets arrive 1 turn faster, raid loot +25% |
| **Fleet Command** | 2,700 Lm, 25 Alloys, 8 Antimatter | 5 turns | Attack +20%, fleet cap +50%, unlocks Sieges |
| **Consensus Engine** | 2,100 Lm, 12 He-3 | 4 turns | Stability settles twice as fast, +3 AP/turn |

### Type III — Galactic Projects
| Project | Cost | Time | Effect |
| --- | --- | --- | --- |
| **Keystone Gate** | 8,000 Lm, 60 DM Ore | 8 turns | +12 AP/turn |
| **Galactic Grid** | 7,000 Lm, 45 He-3 | 7 turns | +15 Energy (once), income +25%, cuts Type II/III energy drain in half |
| **Transmutation Nexus** | 7,500 Lm, 3 AM Drives, 2 Meta-Alloys | 7 turns | Income +20%, +25% industrial yield, +10 AP/turn |
| **Matrioshka Archive** | 6,500 Lm, 30 Antimatter | 7 turns | +10 AP/turn |
| **Hegemony Fleet** | 7,000 Lm, 60 Alloys, 22 Antimatter | 7 turns | Attack +30%, defense +30% |

### Extragalactic Horizon Works *(Unlocks after Third Ascension)*
| Project | Cost | Time | Effect |
| --- | --- | --- | --- |
| **Intergalactic Gate** | 18,000 Lm, 8 Cryo-Cond, 6 AM Drives, 5 Meta-Alloys | 6 turns | +18 AP/turn, income +20%, market fee −0.2% |
| **Zero-Point Array** | 20,000 Lm, 8 Phase Cores, 5 AM Drives, 80 Antimatter | 6 turns | +25 Energy (once), stops tier energy drain, +12 AP/turn |
| **Void Ark** | 28,000 Lm, 120 He-3, 80 Antimatter, 8 AM Drives, 8 Meta-Alloys | 8 turns | +25 AP/turn, attack & defense +35%, primes Seed Expedition |

### Fund the Ascension & Post-Ascension Cycles
- **Fund the Ascension:** In **Build → Projects**, convert Lumen and Antimatter Cells directly into **+10 AP** or **+50 AP** increments (cost scales with your current Civilization Type).
- **Long Dawn Crises & Seed Expeditions:** After completing Third Ascension, periodic **Long Dawn Crises** appear on the Council banner and can be resolved without spending a dispatch. Building the **Void Ark** (or reaching **3,500 AP**) lets you launch a **Seed Expedition** from **Nation**, carrying a permanent **Legacy Boon**, optional **Cycle Focus** challenges, and your **Hall of Ages** record into a new Cycle.

---

## 9. Fleets & Gate Conflicts

Build a **Naval Yard** to commission ships and launch expeditions against the **6 rival nations** in your sector.

### Ship Classes & Counter Triangle
Every ship class beats one counterpart (+50% damage dealt) and is weak to another (−25% damage dealt):

| Class | Base Cost | Attack | Hull | Upkeep / Turn | Beats |
| --- | --- | --- | --- | --- | --- |
| **Raider** | 60 Lm, 1 Alloy *(48 Lm for Wayfare)* | 4 | 10 | 1 Lm | **Dreadnought** |
| **Lancer** | 110 Lm, 2 Alloys, 1 Antimatter | 7 | 16 | 2 Lm | **Raider** |
| **Dreadnought** | 260 Lm, 6 Alloys, 2 Antimatter *(208 Lm for Forge)* | 18 | 60 | 6 Lm | **Lancer** |

### Logistics, Vaults & Diplomacy
- **Fleet Cap & Home Guard:** Base fleet cap is **30 / 40 / 50 ships** across Types I / II / III (expandable via Fleet Command). Rival fleet scaling caps relative to your stage so fleets remain manageable. Your homeworld always keeps a scaling **Home Guard** that defends without permanent loss.
- **Raid Vaults:** Your home vaults protect **25%** of treasury and commodities from enemy raids by default (**70%** with Planetary Shield, up to **90%** with Void Vanguard).
- **Fuel & Upkeep:** Active ships burn **Helium-3** (1 unit per 8 ships per turn) and **Lumen** upkeep every turn. Running out of fuel penalizes combat strength by 25%; negative treasury causes fleet desertion.
- **Founding Protection & Engagement Range:** New civilizations cannot be attacked for the first **15 turns**. You can only engage rivals whose power falls between **50% and 200%** of yours.
- **Diplomacy & Accord Summits:** Sign **10-turn Non-Aggression Pacts** with hostile factions anytime. In **Type III+**, **Federate** low-hostility rivals into your Galactic Accord (**+25 AP** and **+2 AP/turn**) or **Subjugate** weaker rivals (**+15 AP** and steady Lumen & commodity tribute). Federated allies periodically convene **Accord Summits** on the Council banner for joint projects and research without spending a dispatch.
- **Missions:**
  - **Raid:** Steal part of a rival's treasury and commodity stockpile.
  - **Blockade:** Halts a rival's raids for 6 turns and restricts their export supply (+8% price shock).
  - **Siege** *(requires Type II + Fleet Command)*: Cripples a rival's fleet and extracts a share of their production for 6 turns.

---

## 10. Comms & Stellar Dossier

- **Comms:** Receive periodic **Market Briefs** (Buy / Sell / Hold / Wait calls), **Intelligence Whispers** hinting at upcoming dispatches and required stores, **Rival Wire** updates, **Fleet Warnings**, and **Treasury Reports**. Comms messages are informational only and never require a reply.
- **Stellar Dossier (**Nation** tab):** Tracks your civilization's surveyed horizons across five stages—from your Planetary Cradle and Star System out to Sector Lanes, the Galactic Rim, and what lies beyond the Third Ascension.
