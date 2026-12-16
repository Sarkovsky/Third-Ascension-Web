// Static game content: stats, doctrines, commodities, market events and lore.

export const STATS = [
  { k: 'econ', name: 'Economy' },
  { k: 'civil', name: 'Civil Freedom' },
  { k: 'polit', name: 'Political Freedom' },
  { k: 'energy', name: 'Energy Output' },
  { k: 'lumen', name: 'Lumen Income' },
  { k: 'stab', name: 'Stability' },
];
// Order of the 7 deltas in every option: [Econ, Civil, Pol, Energy, LumenInc, Stab, AscPts]
export const DELTA_KEYS = ['econ', 'civil', 'polit', 'energy', 'lumen', 'stab', 'ap'];

export const TIERS = [
  { n: 1, name: 'Type I', sub: 'Planetary', at: 0 },
  { n: 2, name: 'Type II', sub: 'Stellar', at: 300 },
  { n: 3, name: 'Type III', sub: 'Galactic', at: 1200 },
];
export const ASCENSION_AT = 3000; // Third Ascension: full command of a galaxy
export const DISPATCH_MAX = 5;
export const dispatchMax = tier => 5 * Math.max(1, Math.min(3, tier || 1)); // Type I: 5, Type II: 10, Type III: 15
export const DISPATCH_MIN_MS = 30 * 60 * 1000; // 30 minutes minimum per dispatch
export const DISPATCH_MAX_MS = 90 * 60 * 1000; // 1 hour 30 minutes maximum per dispatch
export const DISPATCH_RECHARGE_MS = DISPATCH_MIN_MS;
export const DECADENCE_PHASE_AP = 600; // Late mid-game threshold (Type II near Type III)
export const DECADENCE_FALL_AT = 65;
export const DECADENCE_RECOVER_AT = 35;
export const DECADENCE_TRUST_MIN = 60;
export const DECADENCE_PERMANENT_AT = 92;

export const DOCTRINES = {
  vigil: {
    name: 'The Vigil', title: 'Doctrine of the Long Hearth', axis: ['Hub', 'Stewardship'], color: '#7fd6ff',
    res: { lm: 1250, he3: 18, dmo: 6, alloy: 8, anti: 4 },
    start: { econ: 45, civil: 40, polit: 35, energy: 60, lumen: 40, stab: 75, ap: 0 }, commodity: 'he3',
    story: 'When the Meridian Grid failed, one council kept the lights on by counting every watt and trusting no one with the count but itself. The Vigil believes the climb fails if the base collapses first. Its people are disciplined, cautious and rarely surprised.',
    perk: ['Reserve Doctrine', 'Energy losses hit at half strength.'],
    weak: ['Slow Climb', 'Ascension Points gain 20% slower.'],
    early: ['rationing', 'data_archive', 'birth_policy'],
  },
  forge: {
    name: 'The Forge', title: 'Doctrine of the Great Work', axis: ['Hub', 'Expansion'], color: '#ff7a3d',
    res: { lm: 1300, he3: 8, dmo: 6, alloy: 20, anti: 4 },
    start: { econ: 70, civil: 25, polit: 20, energy: 55, lumen: 60, stab: 55, ap: 50 }, commodity: 'alloy',
    story: 'The Forge answered the dark with furnaces. A single directorate commands the mines and yards, and it believes only one thing builds a galaxy-spanning civilization: unrelenting, centrally planned output.',
    perk: ['Great Work', 'Megastructures cost 20% less Lumen and Type II unlocks 15% sooner.'],
    weak: ['Brittle Order', 'Stability losses hit 25% harder.'],
    early: ['mining_strike', 'emergency_powers', 'grid_sale'],
  },
  commons: {
    name: 'The Commons', title: 'Doctrine of the Shared Flame', axis: ['Web', 'Stewardship'], color: '#9be38a',
    res: { lm: 1200, he3: 8, dmo: 6, alloy: 8, anti: 15 },
    start: { econ: 40, civil: 80, polit: 75, energy: 50, lumen: 35, stab: 65, ap: 10 }, commodity: 'anti',
    story: 'The Commons treats energy as something held in trust. Councils of citizens, researchers and workers decide together, slowly and loudly. They waste little, trust a lot, and invent more than anyone expects.',
    perk: ['Commons Dividend', 'Reforms that widen freedom give +2 Stability; Science issues give +3 Ascension Points.'],
    weak: ['Thin Purse', 'Lumen income per turn is 10% lower.'],
    early: ['protest', 'research_funding', 'press_leak'],
  },
  wayfare: {
    name: 'The Wayfare', title: 'Doctrine of the Open Gate', axis: ['Web', 'Expansion'], color: '#e7a6ff',
    res: { lm: 1400, he3: 8, dmo: 16, alloy: 6, anti: 4 },
    start: { econ: 60, civil: 70, polit: 65, energy: 40, lumen: 70, stab: 40, ap: 30 }, commodity: 'dmo',
    story: 'The Wayfare cut loose its gates and let anyone dock, trade or settle. Its cities are crossroads, its laws are loose, and its fortunes swing wildly. Everyone arrives eventually, and not all of them are friendly.',
    perk: ['Open Gates', 'Market fees drop to 0.5%; Colonization issues pay a Lumen bonus.'],
    weak: ['Volatile Order', 'Stability swings 30% wider.'],
    early: ['land_rush', 'smuggling', 'gate_toll'],
  },
  concord: {
    name: 'The Concord', title: 'Doctrine of the Middle Path', axis: ['Center', 'Center'], color: '#e8e2d0',
    start: null, commodity: null,
    story: 'Worlds that refuse to choose a side find the Concord: a balanced, adaptable civilization that borrows from every doctrine and commits to none.',
    perk: ['Balance', 'No strong perk.'], weak: ['None', 'No strong weakness.'], early: [],
  },
};

export const COMMODITIES = [
  { id: 'he3', cat: 'raw', name: 'Helium-3', short: 'He-3', base: 120, vol: 0.04, liq: 400, color: '#7fd6ff' },
  { id: 'dmo', cat: 'raw', name: 'Dark-Matter Ore', short: 'DM Ore', base: 180, vol: 0.05, liq: 400, color: '#b49cff' },
  { id: 'alloy', cat: 'raw', name: 'Stellar-Grade Alloys', short: 'Alloys', base: 90, vol: 0.035, liq: 400, color: '#ffb36b' },
  { id: 'anti', cat: 'raw', name: 'Antimatter Cells', short: 'Antimatter', base: 260, vol: 0.08, liq: 400, color: '#ff6f8f' },
  { id: 'cryo', cat: 'product', tier: 1, name: 'Cryo-Superconductors', short: 'Cryo-Cond', base: 460, vol: 0.055, liq: 160, color: '#5eead4' },
  { id: 'core', cat: 'product', tier: 1, name: 'Phase-Locked Cores', short: 'Phase Cores', base: 720, vol: 0.065, liq: 130, color: '#d8b4fe' },
  { id: 'drive', cat: 'product', tier: 2, name: 'Antimatter Drives', short: 'AM Drives', base: 1080, vol: 0.085, liq: 100, color: '#fda4af' },
  { id: 'frame', cat: 'product', tier: 2, name: 'Astral Meta-Alloys', short: 'Meta-Alloys', base: 1650, vol: 0.075, liq: 80, color: '#fde047' },
];
export const RAW_COMMODITIES = COMMODITIES.filter(c => c.cat === 'raw');
export const PRODUCTS = COMMODITIES.filter(c => c.cat === 'product');
export const COMM_BY_NAME = Object.fromEntries(COMMODITIES.map(c => [c.name, c.id]));

export const MARKET_EVENTS = [
  ['he3', 14, 'Storm season on the gas giants cuts Helium-3 harvests.'],
  ['he3', -12, 'A new scoop fleet floods the lanes with Helium-3.'],
  ['dmo', 18, 'A collapsed mining belt seals three Dark-Matter shafts.'],
  ['dmo', -15, 'Prospectors strike a rich Dark-Matter seam near a dead star.'],
  ['alloy', 10, 'Shipyards across the Lattice place record alloy orders.'],
  ['alloy', -9, 'A forge orbiting a red giant comes online early.'],
  ['anti', 20, 'A containment scare halts two antimatter refineries.'],
  ['anti', -16, 'A refinery breakthrough doubles antimatter yields.'],
  ['he3', 8, 'A cold cycle on the core worlds lifts fusion demand.'],
  ['dmo', 9, 'Gate builders bid up Dark-Matter Ore for a new relay.'],
  ['alloy', -7, 'Salvage crews strip a derelict station for alloys.'],
  ['anti', 11, 'Fleet admirals stockpile antimatter after a border scare.'],
  ['cryo', 15, 'Core-world grid retrofits spark a rush for Cryo-Superconductors.'],
  ['cryo', -12, 'Automated quenching lines flood the Exchange with Cryo-Superconductors.'],
  ['core', 16, 'New relay anchors bid up Phase-Locked Cores across three sectors.'],
  ['core', -13, 'A decommissioned orbital ring releases surplus Phase-Locked Cores.'],
  ['drive', 19, 'Naval yards pay steep premiums for flight-certified Antimatter Drives.'],
  ['drive', -14, 'Standardized thruster tooling cuts Antimatter Drive assembly times.'],
  ['frame', 18, 'Megastructure contractors corner the supply of Astral Meta-Alloys.'],
  ['frame', -15, 'A stellar-flare crucible finishes a record pour of Astral Meta-Alloys.'],
];

export const LORE = [
  ['I. The Last Harvest', [
    'The year is 2214, and the lights of Earth are going out one district at a time.',
    'Nobody remembers a single moment when it began. The oceans were strip-mined for their dissolved metals. The crust was drilled until the deepest shafts hit rock too hot to touch. The last fusion reserves, once thought endless, were split among fewer reactors every decade, until the day the Meridian Grid flickered and a quarter of a billion people sat in the dark.',
    'The harvest that year was the final one. Vertical farms ran at a third of capacity. Desalination plants rationed water by the cup. In the cities, the old glass towers stood half-lit, their upper floors abandoned, like teeth in a dying mouth.',
    'The scientists had warned for centuries. They were right, and being right changed nothing.']],
  ['II. The Silence Between the Stars', [
    'Earth was never alone in this.',
    'Two centuries earlier, the first deep-space expeditions had built the Lattice, a web of relay gates stretching across galaxies. Through it, humanity seeded new worlds: green ones, blue ones, rust-red ones terraformed into cradles. Each colony was a promise that the species would not die in a single place.',
    'But every colony repeated Earth’s mistake, only faster. Bright expansion. Cheap power. Reckless consumption. Then the same slow strangulation, on world after world, across a dozen galaxies.',
    'Then the Lattice itself began to fall quiet. Gate-stations went dark. Messages that once crossed light-years in seconds arrived late, thin, or not at all. The relay network ran on energy too, and there was less of it every year.']],
  ['III. The Accord of Embers', [
    'They met in the dark, because there was no power to spare for light.',
    'Delegates from every surviving world crowded into the Cinder Hall, a decommissioned relay station on the edge of the Sol system, lit by hand-crank lanterns and the glow of a single failing reactor. The arguments lasted nine days.',
    'On the ninth night, a retired engineer named Ilyra Voss stood and spoke for less than a minute: “No civilization survives alone, and none survives small. We either climb, or we are the last of our kind.”',
    'The Accord of Embers was signed by lantern light. It named a single doctrine, the Third Ascension: humanity would climb the ladder of energy itself. Type I: command the power of a planet. Type II: harness a star. Type III: wield the energy of an entire galaxy.']],
  ['IV. The Lumen', [
    'Hope needed an economy. The Accord’s architects built the Lumen, a currency backed by usable energy. One Lumen is a fixed measure of power, verified at the gates and traded across the Lattice.',
    'Soon the gates carried more than messages. Convoys hauled Helium-3 from gas giants, Dark-Matter Ore from collapsed mining belts, Stellar-Grade Alloys from forges orbiting dying suns, and Antimatter Cells from refineries no one wanted to live near. Every shipment moved prices, and prices moved fortunes. Fortunes toppled governments.']],
  ['V. The Weight of Choice', [
    'Now you stand where Ilyra Voss once stood. The reactors hum beneath your feet. The Lattice map glows on your desk, a thousand lit worlds and a thousand dark ones.',
    'Soon the first dispatches will arrive. Every path costs something. Some of the costs are Lumen. Some are not.',
    'The long dark is behind you. The dawn is a long way off. Begin.']],
];

/* ---------- founding ---------- */
export const HOMEWORLDS = {
  gasmoon: { name: 'Gas-Giant Moon', prod: 'he3', bonus: { energy: 5 }, note: '+5 Energy',
    story: 'Your cities ring a frozen moon, and the giant below breathes Helium-3 into your scoops.' },
  belt: { name: 'Shattered Belt', prod: 'dmo', bonus: { econ: 5 }, note: '+5 Economy',
    story: 'A broken world of tethered rocks. Its miners pull Dark-Matter Ore from shafts older than the Accord.' },
  ring: { name: 'Forge Ring', prod: 'alloy', bonus: { stab: 5 }, note: '+5 Stability',
    story: 'A habitat ring around a dying sun. Its furnaces never cool, and neither does its pride.' },
  refinery: { name: 'Refinery Moon', prod: 'anti', bonus: { lumen: 5, stab: -3 }, note: '+5 Lumen Income, −3 Stability',
    story: 'An airless moon of antimatter refineries. Everyone is paid well, and nobody sleeps soundly.' },
};

export const FOUNDING = [
  { q: 'The first winter of the Accord. Who gets the heat?', o: [
    ['Everyone, equally, by ration card.', { civil: 5, econ: -4 }],
    ['The workers who keep the reactors running.', { econ: 5, civil: -3 }],
    ['Whoever the Council decides.', { stab: 5, polit: -5 }]] },
  { q: 'The press asks for the real energy reserve numbers.', o: [
    ['Publish everything.', { polit: 5, stab: -3 }],
    ['Publish a careful summary.', { stab: 2 }],
    ['Classify them.', { polit: -5, stab: 5 }]] },
  { q: 'Your first surplus of Lumen goes to…', o: [
    ['The reactors.', { energy: 5, lumen: -3 }],
    ['The market and its traders.', { lumen: 5, econ: 2, stab: -2 }],
    ['The archive and the schools.', { ap: 20, econ: -3 }]] },
];

export const TIPS = [
  'Every response costs or earns resources, shown on each option. If you can\u2019t afford a response it is locked, so keep Lumen and commodities in stock.',
  'Stats near 0 or 100 are hard to push further, and some choices queue a follow-up a few turns later. Watch for the Follow-up tag.',
  'Open Build to farm raw resources and run Metallurgy & Industrial Plants: turning raw ore and alloys into Cryo-Superconductors, Phase Cores, AM Drives and Meta-Alloys multiplies their market value.',
  'To climb a Type you need Ascension Points, two finished projects and the resources for the ascension rite. Check Comms for market briefs and hints about coming dispatches.',
  'Rival nations will start raiding after turn 15. Build a Naval Yard for a fleet, and keep Helium-3 in stock: ships burn it as fuel every turn.',
];

/* ---------- projects ---------- */
// cost: Lumen + commodity units; fx: once = one-time stat change on completion, others are standing modifiers.
export const PROJECTS = [
  { id: 'mirror', t: 1, name: 'Orbital Mirror Array', cost: { lm: 1200, alloy: 15 }, turns: 4, fx: { once: { energy: 8 }, apTurn: 1 }, desc: '+8 Energy, +1 AP per turn' },
  { id: 'exchange', t: 1, name: 'Gate Exchange', cost: { lm: 1000, dmo: 10 }, turns: 3, fx: { fee: -0.005, prod: 1 }, desc: 'Market fee −0.5%, +1 production' },
  { id: 'guildhouse', t: 1, name: 'Metallurgical Guildhouse', cost: { lm: 1100, alloy: 16, he3: 6 }, turns: 3, fx: { mfgFee: -0.2, apTurn: 1 }, desc: 'Manufacturing fees −20%, +1 AP per turn' },
  { id: 'yard', t: 1, name: 'Naval Yard', cost: { lm: 1200, alloy: 20 }, turns: 4, fx: { yard: 1 }, desc: 'Unlocks fleets and missions' },
  { id: 'shield', t: 1, name: 'Planetary Shield', cost: { lm: 1400, alloy: 10, anti: 6 }, turns: 4, fx: { def: 0.3, vault: 0.45 }, desc: 'Defence +30%, Raid Vault protection +45%' },
  { id: 'archive', t: 1, name: 'Deep Archive', cost: { lm: 900, he3: 8 }, turns: 3, fx: { apTurn: 3 }, desc: '+3 AP per turn' },
  { id: 'swarm', t: 2, name: 'Stellar Collector Swarm', cost: { lm: 3000, alloy: 30 }, turns: 6, fx: { once: { energy: 12 }, apTurn: 4 }, desc: '+12 Energy, +4 AP per turn' },
  { id: 'foundry', t: 2, name: 'Antimatter Foundry', cost: { lm: 2600, anti: 15 }, turns: 5, fx: { prod: 2, income: 0.15 }, desc: '+2 production, income +15%' },
  { id: 'superforge', t: 2, name: 'Orbital Super-Forge', cost: { lm: 2800, cryo: 3, core: 2 }, turns: 5, fx: { prod: 2, mfgYield: 0.15, apTurn: 3 }, desc: '+2 production, +15% industrial yield, +3 AP/turn' },
  { id: 'relay', t: 2, name: 'Relay Hub', cost: { lm: 2300, dmo: 20 }, turns: 5, fx: { travel: -1, loot: 0.25 }, desc: 'Fleets arrive a turn sooner, loot +25%' },
  { id: 'command', t: 2, name: 'Fleet Command', cost: { lm: 2700, alloy: 25, anti: 8 }, turns: 5, fx: { atk: 0.2, cap: 0.5, siege: 1 }, desc: 'Attack +20%, fleet cap +50%, unlocks sieges' },
  { id: 'consensus', t: 2, name: 'Consensus Engine', cost: { lm: 2100, he3: 12 }, turns: 4, fx: { pull: 1, apTurn: 3 }, desc: 'Stability settles twice as fast, +3 AP per turn' },
  { id: 'keystone', t: 3, name: 'Keystone Gate', cost: { lm: 8000, dmo: 60 }, turns: 8, fx: { apTurn: 12 }, desc: '+12 AP per turn' },
  { id: 'grid', t: 3, name: 'Galactic Grid', cost: { lm: 7000, he3: 45 }, turns: 7, fx: { once: { energy: 15 }, income: 0.25, energySustain: 0.5 }, desc: '+15 Energy, income +25%, cuts Type II/III energy drain in half' },
  { id: 'transmuter', t: 3, name: 'Transmutation Nexus', cost: { lm: 7500, drive: 3, frame: 2 }, turns: 7, fx: { income: 0.2, mfgYield: 0.25, apTurn: 10 }, desc: 'Income +20%, +25% industrial yield, +10 AP/turn' },
  { id: 'matrioshka', t: 3, name: 'Matrioshka Archive', cost: { lm: 6500, anti: 30 }, turns: 7, fx: { apTurn: 10 }, desc: '+10 AP per turn' },
  { id: 'hegemony', t: 3, name: 'Hegemony Fleet', cost: { lm: 7000, alloy: 60, anti: 22 }, turns: 7, fx: { atk: 0.3, def: 0.3 }, desc: 'Attack +30%, defence +30%' },
];
export const PROJECTS_PER_TIER = 2;

export const HORIZON_WORKS = [
  { id: 'hgate', t: 4, name: 'Intergalactic Gate', cost: { lm: 18000, cryo: 8, drive: 6, frame: 5 }, turns: 6, fx: { apTurn: 18, income: 0.2, fee: -0.002 }, desc: '+18 AP/turn, income +20%, market fee −0.2%' },
  { id: 'zparray', t: 4, name: 'Zero-Point Array', cost: { lm: 20000, core: 8, drive: 5, anti: 80 }, turns: 6, fx: { once: { energy: 25 }, energyZero: 1, apTurn: 12 }, desc: '+25 Energy, stops tier energy drain, +12 AP/turn' },
  { id: 'voidark', t: 4, name: 'Void Ark', cost: { lm: 28000, he3: 120, anti: 80, drive: 8, frame: 8 }, turns: 8, fx: { apTurn: 25, atk: 0.35, def: 0.35 }, desc: '+25 AP/turn, fleet attack & defence +35%, primes Seed Expedition' },
];

export const LONG_DAWN_CRISES = [
  {
    id: 'gate_fracture',
    title: 'Dark-Matter Gate Fracture',
    prompt: 'A primary relay corridor near the Outer Reach is shearing space-time under Type III traffic.',
    o: [
      { label: 'Stabilize with Phase Cores & Meta-Alloys', cost: { lm: 4000, core: 3, frame: 2 }, d: { ap: 120, energy: 6 }, trust: 4, dec: -3, note: 'Restores grid integrity across the sector.' },
      { label: 'Throttle sector reactors to bleed tension', cost: {}, d: { ap: 60, energy: -10, stab: 2 }, trust: 0, dec: 0, note: 'Saves stock at the cost of grid output.' },
      { label: 'Seal the lane and reroute convoys', cost: { he3: 35 }, d: { ap: 40, econ: -3 }, trust: -2, dec: 2, note: 'Quick containment, though commerce slows.' },
    ],
  },
  {
    id: 'extragalactic_signal',
    title: 'The Extragalactic Signal',
    prompt: 'Deep receivers beyond the galactic halo are locking onto a structured carrier wave from a neighboring galaxy.',
    o: [
      { label: 'Beam a full-spectrum Accord greeting', cost: { lm: 5000, anti: 30, drive: 2 }, d: { ap: 140, civil: 5, polit: 5 }, trust: 4, dec: -4, note: 'Broadcasts the Accord across intergalactic space.' },
      { label: 'Harvest the carrier beam with Cryo arrays', cost: { lm: 2500, cryo: 4 }, d: { ap: 80, energy: 10 }, trust: -3, dec: 2, note: 'Extracts raw vacuum energy rather than answering.' },
      { label: 'Jam the carrier and fortify the rim', cost: { alloy: 40 }, d: { ap: 50, stab: 5 }, trust: 1, dec: 0, note: 'Prioritizes planetary security over contact.' },
    ],
  },
  {
    id: 'accord_reckoning',
    title: 'The Long Dawn Reckoning',
    prompt: 'Outer hubs demand a lasting constitutional compact now that scarcity is broken.',
    o: [
      { label: 'Enshrine shared governance across every hub', cost: { lm: 6000 }, d: { ap: 100, civil: 6, polit: 6 }, trust: 8, dec: -10, note: 'Deeply renews public confidence in the Accord.' },
      { label: 'Bind the ministries under technocratic oversight', cost: { cryo: 3, core: 3 }, d: { ap: 110, econ: 5, polit: -4 }, trust: -2, dec: 3, note: 'Maximizes throughput while tightening control.' },
      { label: 'Fund public energy dividends across the ring', cost: { lm: 3500, he3: 40 }, d: { ap: 80, stab: 8 }, trust: 4, dec: -5, note: 'Calms unrest with abundant hearth power.' },
    ],
  },
  {
    id: 'rogue_coalition',
    title: 'Outer Rim Coalition',
    prompt: 'Holdout factions along the outer lanes are coordinating against your hegemony.',
    o: [
      { label: 'Deploy fleet deterrence across the rim', cost: { he3: 30 }, minFleet: 12, d: { ap: 130, stab: 5 }, trust: 2, dec: -2, calmAll: -30, note: 'Requires 12+ ships; drops rival hostility sharply.' },
      { label: 'Open emergency trade concessions', cost: { lm: 7000, alloy: 30 }, d: { ap: 90 }, trust: 4, dec: -3, truceTurns: 6, note: 'Buys 6 turns of peace across rival lanes.' },
      { label: 'Hold defensive cordons and endure', cost: {}, d: { ap: 40, stab: -4 }, trust: -3, dec: 4, calmAll: 10, note: 'Costs nothing upfront, but rivals grow bolder.' },
    ],
  },
];

export const LEGACY_BOONS = [
  { id: 'seed_reactor', name: 'Perpetual Hearth', desc: 'Start with +10 Energy Output and 25% slower Type II/III energy drain.' },
  { id: 'seed_foundry', name: 'Ancestral Crucible', desc: 'Start with Cryo-Metallurgy Foundry (Lv 1) and +15% industrial recovery yield.' },
  { id: 'seed_accord', name: 'Elder Compact', desc: 'Gain +15% Ascension Points and start the Decadence phase with +10 Civic Trust.' },
  { id: 'seed_armada', name: 'Void Vanguard', desc: 'Fleet Attack & Defence +15% and +20% extra Raid Vault protection.' },
];

export const ACCORD_SUMMITS = [
  {
    id: 'corridor_compact',
    title: 'Joint Megaproject Corridor',
    prompt: 'Proposes linking outer sector habitats along a shared logistics corridor.',
    o: [
      { label: 'Co-fund the cryogenic freight spine', cost: { lm: 2400, cryo: 2 }, d: { ap: 60, econ: 4, lumen: 3 }, trust: 3, dec: -2, note: 'Raises shared commercial capacity and Accord progress.' },
      { label: 'Open tariff-free gate transit only', cost: { lm: 600 }, d: { ap: 25, econ: 2 }, trust: 2, dec: -1, shock: { id: 'alloy', pct: 6, text: 'Accord transit pact lifts Alloy demand' }, note: 'Modest boost with higher Alloy demand on the Exchange.' },
    ],
  },
  {
    id: 'science_consortium',
    title: 'Accord Research Consortium',
    prompt: 'Invites your academies to pool dark-matter and antimatter telemetry.',
    o: [
      { label: 'Share full Phase Core lab benches', cost: { lm: 1800, core: 2, anti: 12 }, d: { ap: 85, energy: 4 }, trust: 3, dec: -2, note: 'Accelerates joint Ascension research and grid output.' },
      { label: 'Publish open cultural & civic archives', cost: { lm: 800 }, d: { ap: 35, civil: 3, polit: 3 }, trust: 5, dec: -4, note: 'Strengthens Civic Trust across federated worlds.' },
    ],
  },
  {
    id: 'trade_fair',
    title: 'Lattice Cultural & Exchange Fair',
    prompt: 'Wants to host a cycle-wide festival showcasing refined metallurgy and Accord arts.',
    o: [
      { label: 'Sponsor the grand pavilion and artisan stalls', cost: { lm: 2000, alloy: 15 }, d: { ap: 45, stab: 6, civil: 2 }, trust: 6, dec: -5, shock: { id: 'cryo', pct: 7, text: 'Accord Fair spurs Cryo-Superconductor orders' }, note: 'Deeply calms unrest and lifts Cryo demand.' },
      { label: 'Send envoys with ceremonial tokens', cost: {}, d: { ap: 20, stab: 2 }, trust: 2, dec: -1, note: 'Warm goodwill with zero resource outlay.' },
    ],
  },
  {
    id: 'frontier_patrol',
    title: 'Joint Frontier Aid & Patrol',
    prompt: 'Requests coordinated convoy escorts along unaligned outer lanes.',
    o: [
      { label: 'Dispatch joint escort fuel and hull plating', cost: { he3: 16, alloy: 12 }, d: { ap: 55, stab: 4 }, trust: 3, dec: -2, calmAll: -12, note: 'Cools outer-lane hostility across neighboring factions.' },
      { label: 'Coordinate sensor relays passively', cost: {}, d: { ap: 25, energy: 2 }, trust: 1, dec: 0, note: 'Light coordination with no material spend.' },
    ],
  },
];

export const CYCLE_CHALLENGES = [
  { id: 'none', name: 'Open Horizon', desc: 'Standard cycle with no self-imposed restrictions.' },
  { id: 'pacifist', name: 'Accord Pacifist', desc: 'Reach Third Ascension without launching an offensive Raid, Blockade, or Siege.' },
  { id: 'pure_civic', name: 'Pure Civic Flame', desc: 'Reach Third Ascension without ever falling into Decadence.' },
  { id: 'austere', name: 'Zero Decrees', desc: 'Reach Third Ascension without ever forcing an Emergency Decree.' },
];

/* ---------- fleets ---------- */
export const SHIPS = {
  raider: { name: 'Raider', atk: 4, hp: 10, beats: 'dread', cost: { lm: 60, alloy: 1 }, upkeep: 1 },
  lancer: { name: 'Lancer', atk: 7, hp: 16, beats: 'raider', cost: { lm: 110, alloy: 2, anti: 1 }, upkeep: 2 },
  dread: { name: 'Dreadnought', atk: 18, hp: 60, beats: 'lancer', cost: { lm: 260, alloy: 6, anti: 2 }, upkeep: 6 },
};
export const MISSIONS = {
  raid: { name: 'Raid', desc: 'Steal part of their treasury and stockpile.' },
  blockade: { name: 'Blockade', desc: 'Stop their raids for 6 turns and cut their supply: their commodity rises 8%.' },
  siege: { name: 'Siege', desc: 'Cripple their fleet and take a share of their production for 6 turns. Needs Type II and Fleet Command.' },
};
export const PROTECT_TURNS = 15;

/* ---------- resource extractors (farming) ---------- */
// out: units per level per turn before tier and homeworld bonuses. Each level draws 1 power; power = Energy / 4.
export const EXTRACTORS = {
  he3: { name: 'Helium-3 Scoop', verb: 'skims Helium-3 from a gas giant', cost: { lm: 260, alloy: 2 }, out: 2 },
  dmo: { name: 'Dark-Matter Shaft', verb: 'mines Dark-Matter Ore from a collapsed belt', cost: { lm: 320, alloy: 3 }, out: 1.5 },
  alloy: { name: 'Alloy Foundry', verb: 'smelts Stellar-Grade Alloys in a star-forge', cost: { lm: 300, he3: 3 }, out: 2 },
  anti: { name: 'Antimatter Refinery', verb: 'refines Antimatter Cells behind magnetic walls', cost: { lm: 420, alloy: 4, he3: 2 }, out: 1 },
};
export const EXTRACTOR_MAX_LVL = 5, EXTRACTOR_GROWTH = 1.6, HOME_BONUS = 0.5;
export const siteSlots = tier => 2 + 2 * tier;

/* ---------- metallurgy & industrial manufacturing ---------- */
export const PLANTS = {
  cryo: {
    id: 'cryo', name: 'Cryo-Metallurgy Foundry', tier: 1, app: 'Cryogenic Metallurgy',
    verb: 'quenches Stellar Alloys in superfluid Helium-3 to draw lossless Cryo-Superconductors',
    buildCost: { lm: 550, alloy: 6, he3: 4 },
    in: { alloy: 2, he3: 1 }, lm: 40, out: 1,
  },
  core: {
    id: 'core', name: 'Phase Containment Forge', tier: 1, app: 'Heavy Metallurgy',
    verb: 'compresses Dark-Matter Ore inside stellar-grade alloy shells into Phase-Locked Cores',
    buildCost: { lm: 750, alloy: 8, dmo: 4 },
    in: { alloy: 2, dmo: 2 }, lm: 60, out: 1,
  },
  drive: {
    id: 'drive', name: 'Antimatter Propulsion Works', tier: 2, app: 'Precision Propulsion',
    verb: 'machines magnetic containment nozzles and injectors into Antimatter Drives',
    buildCost: { lm: 1600, alloy: 14, anti: 4, cryo: 2 },
    in: { alloy: 3, anti: 2, he3: 1 }, lm: 80, out: 1,
  },
  frame: {
    id: 'frame', name: 'Transmutation Crucible', tier: 2, app: 'Apex Metallurgy',
    verb: 'fuses Cryo-Superconductors, Phase Cores and Antimatter into Astral Meta-Alloys',
    buildCost: { lm: 2400, cryo: 3, core: 2, anti: 4 },
    in: { cryo: 1, core: 1, anti: 1 }, lm: 90, out: 1,
  },
};
export const PLANT_MAX_LVL = 5, PLANT_GROWTH = 1.65;

/* ---------- resources for ascension and war ---------- */
// The rite is consumed when you climb: tier 2, tier 3, then the Third Ascension (key 4).
export const RITES = {
  2: { he3: 30, alloy: 20 },
  3: { he3: 60, dmo: 30, alloy: 40, anti: 25, cryo: 4, core: 3 },
  4: { he3: 100, dmo: 100, alloy: 100, anti: 100, cryo: 8, core: 6, drive: 4, frame: 3 },
};
export const FUEL_PER_SHIPS = 8;   // 1 Helium-3 per 8 ships each turn
export const AP_ANTI_PER_10 = 1;   // funding 10 AP also burns 1 Antimatter per tier

/* ---------- comms ---------- */
export const HINT_PHRASES = {
  Energy: 'the reactor halls are restless', Economy: 'bankers are meeting behind closed doors', Trade: 'gate traders are nervous',
  Labor: 'the work crews are muttering', Governance: 'the Council chambers are buzzing', 'Civil Liberties': 'the press is digging into something',
  Culture: 'the temples and theatres are restless', Science: 'the academies are guarding a secret', Military: 'admirals are lobbying hard',
  Security: 'border patrols report strange movements', Colonization: 'the frontier is stirring', Society: 'the streets are talking',
  Diplomacy: 'envoys are crossing the Lattice in a hurry', Lattice: 'the gate architects want an audience',
  Metallurgy: 'the smelting syndicates and foundry masters are clashing', Industry: 'orbital factories are running hot',
  Decadence: 'civic faith is fraying behind gilded walls',
};
export const RIVAL_NEWS = [
  '{r} signed a grain-for-fuel pact with two frontier worlds.',
  '{r} purged its trade ministry after a bribery scandal.',
  '{r} opened a new relay gate toward the rim.',
  'Riots broke out in the capital of {r} after a blackout.',
  '{r} announced record {c} output this cycle.',
  '{r} is quietly buying up {c} through shell traders.',
];
