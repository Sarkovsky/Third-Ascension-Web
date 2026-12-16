// Nation rules: dispatches, perks, linked stats, production, projects, tiers, doctrine drift,
// fleets and rival nations.
import { DOCTRINES, DELTA_KEYS, TIERS, ASCENSION_AT, dispatchMax, DISPATCH_MIN_MS, DISPATCH_MAX_MS,
  DECADENCE_PHASE_AP, DECADENCE_FALL_AT, DECADENCE_RECOVER_AT, DECADENCE_TRUST_MIN, DECADENCE_PERMANENT_AT,
  COMMODITIES, RAW_COMMODITIES, COMM_BY_NAME, HOMEWORLDS, FOUNDING,
  PROJECTS, HORIZON_WORKS, LONG_DAWN_CRISES, ACCORD_SUMMITS, LEGACY_BOONS, CYCLE_CHALLENGES, PROJECTS_PER_TIER, SHIPS, PROTECT_TURNS, EXTRACTORS, EXTRACTOR_MAX_LVL, EXTRACTOR_GROWTH, HOME_BONUS, siteSlots,
  PLANTS, PLANT_MAX_LVL, PLANT_GROWTH, RITES, FUEL_PER_SHIPS, AP_ANTI_PER_10 } from './content.js';
import { battle, strength, count, morale, fleetLine, TYPES } from './combat.js';

export const BASE_FEE = 0.02, WAYFARE_FEE = 0.005, AP_COST = 25;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = Math.round, r1 = x => Math.round(x * 10) / 10;
const SK = ['econ', 'civil', 'polit', 'energy', 'lumen', 'stab'];
const ALL_PROJECTS = [...PROJECTS, ...HORIZON_WORKS];
const PBY = Object.fromEntries(ALL_PROJECTS.map(p => [p.id, p]));
const CBY = Object.fromEntries(COMMODITIES.map(c => [c.id, c]));

/* ---------- data index ---------- */
export function indexIssues(list) {
  const byId = new Map(list.map(i => [i.id, i]));
  const byTier = { 1: [], 2: [], 3: [] };
  const cap = x => x[0].toUpperCase() + x.slice(1);
  for (const i of list) { i.ti = cap(i.ti); i.p = cap(i.p); byTier[i.t].push(i); }
  const sids = t => [...new Set(byTier[t].map(i => i.s))];
  const rivals = [...new Set(list.flatMap(i => [...i.p.matchAll(/the (\w+ (?:Concord|Dominion|League|Combine|Protectorate|Syndicate))/g)].map(m => m[1])))];
  return { list, byId, byTier, sids, rivals };
}

/* ---------- new nation ---------- */
export function newNation(name, doctrine, world, answers, data, r = Math.random, legacy = null, challengeId = null) {
  const d = DOCTRINES[doctrine], s = { ...d.start };
  for (const [k, v] of Object.entries(HOMEWORLDS[world].bonus)) s[k] += v;
  answers.forEach((a, i) => { for (const [k, v] of Object.entries(FOUNDING[i].o[a][1])) s[k] += v; });
  const boons = Array.isArray(legacy?.boons) ? [...new Set(legacy.boons)] : [];
  if (boons.includes('seed_reactor')) s.energy += 10;
  const chReq = challengeId || legacy?.nextChallenge || 'none';
  const validCh = CYCLE_CHALLENGES.some(c => c.id === chReq) ? chReq : 'none';
  const pick = a => a[Math.floor(r() * a.length)];
  const hold = {}; for (const c of COMMODITIES) hold[c.id] = { q: 0, cost: 0 };
  for (const c of COMMODITIES) hold[c.id].q = d.res[c.id] || 0;
  hold[HOMEWORLDS[world].prod].q += 5;
  const n = {
    v: 3, name, origin: doctrine, doctrine, world, turn: 0, tier: 1, ap: Math.max(0, s.ap), treasury: d.res.lm,
    stats: Object.fromEntries(SK.map(k => [k, clamp(s[k], 0, 100)])),
    home: { 1: pick(data.sids(1)), 2: pick(data.sids(2)), 3: pick(data.sids(3)) },
    queue: [], recent: [], recentK: [], hold, log: [], issue: null, last: null, ascended: false, created: Date.now(),
    civicTrust: boons.includes('seed_accord') ? 75 : 65,
    challenge: { id: validCh, status: validCh === 'none' ? 'none' : 'active' },
    summit: null, summitsDone: 0, contacts: {},
    legacy: { cycles: legacy?.cycles || 0, boons, challenges: Array.isArray(legacy?.challenges) ? [...new Set(legacy.challenges)] : [], hall: Array.isArray(legacy?.hall) ? legacy.hall.slice(0, 12) : [] },
  };
  if (boons.includes('seed_foundry')) {
    n.plants = { cryo: { lvl: 1, auto: false, frac: 0 } };
  }
  return migrate(n, data, r);
}

// Bring older saves up to date and fill new fields.
export function migrate(n, data, r = Math.random) {
  n.recentK ??= [];
  n.world ??= Object.keys(HOMEWORLDS).find(k => HOMEWORLDS[k].prod === DOCTRINES[n.origin].commodity) || 'gasmoon';
  n.hold ??= {};
  for (const c of COMMODITIES) n.hold[c.id] ??= { q: 0, cost: 0 };
  n.projects ??= { done: [], disabled: [], building: null };
  n.fleet ??= { raider: 0, lancer: 0, dread: 0 };
  n.missions ??= []; n.incoming ??= []; n.reports ??= [];
  n.shieldUntil ??= 0; n.blockadeUntil ??= 0; n.sieges ??= [];
  if (!n.rivals) {
    const names = [...data.rivals].sort(() => r() - 0.5).slice(0, 6);
    const docs = ['vigil', 'forge', 'commons', 'wayfare'];
    n.rivals = names.map((nm, i) => ({
      id: 'r' + i, name: 'The ' + nm, doctrine: docs[i % 4], prod: RAW_COMMODITIES[i % 4].id,
      agg: r1(0.4 + r() * 0.8), ap: R(30 + r() * 60), treasury: R(800 + r() * 900), stock: R(10 + r() * 20),
      fleet: { raider: 2 + Math.floor(r() * 4), lancer: Math.floor(r() * 3), dread: 0 }, hostility: R(r() * 30), calmUntil: 0,
      status: 'hostile', pactUntil: 0,
    }));
  }
  for (const rv of n.rivals) { rv.status ??= 'hostile'; rv.pactUntil ??= 0; }
  n.sites ??= [{ type: HOMEWORLDS[n.world].prod, lvl: 2 }];
  n.plants ??= {};
  for (const id of Object.keys(PLANTS)) {
    n.plants[id] ??= { lvl: 0, auto: false, frac: 0 };
    n.plants[id].frac ??= 0;
  }
  n.protectRite ??= true;
  n.crisis ??= null; n.crisesDone ??= 0;
  n.summit ??= null; n.summitsDone ??= 0;
  n.contacts ??= {};
  n.challenge ??= { id: 'none', status: 'none' };
  n.legacy ??= { cycles: 0, boons: [], challenges: [], hall: [] };
  n.legacy.boons ??= []; n.legacy.challenges ??= []; n.legacy.hall ??= []; n.legacy.cycles ??= 0;
  n.mail ??= []; n.mailSeq ??= 0; n.fuelStarved ??= false;
  const cap = dispatchMax(n.tier);
  n.dispatches ??= cap; n.dispatchAt ??= Date.now();
  if (n.dispatches >= cap) { n.dispatches = cap; n.dispatchDur = null; }
  else if (typeof n.dispatchDur !== 'number' || n.dispatchDur < DISPATCH_MIN_MS || n.dispatchDur > DISPATCH_MAX_MS) {
    n.dispatchDur = rollDispatchMs(r);
  }
  n.civicTrust ??= 65; n.decadence ??= 0; n.decState ??= 'vigorous'; n.decTurns ??= 0; n.decSeenPhase ??= false;
  n.v = 3;
  return n;
}

export const inDecadencePhase = n => n.tier >= 3 || (n.tier >= 2 && n.ap >= DECADENCE_PHASE_AP) || (n.decState && n.decState !== 'vigorous') || (n.decadence || 0) > 0;

export const homeProd = n => HOMEWORLDS[n.world].prod;
export function sectorName(n, data, t = n.tier) {
  const i = data?.byTier?.[t]?.find(x => x.s === n.home?.[t]);
  return i ? i.p.match(/(the world of [A-Za-z]+|the [A-Za-z]+ system|the [A-Za-z]+ Reach)/i)?.[0] ?? '' : '';
}
export function homeWorld(n, data) { return sectorName(n, data, n.tier); }

/* ---------- modifiers from finished projects ---------- */
export function mods(n) {
  const m = {
    apTurn: 0, fee: 0, prod: 0, def: 0, income: 0, atk: 0, cap: 0, travel: 0, loot: 0, pull: 0,
    yard: 0, siege: 0, mfgFee: 0, mfgYield: 0, energySustain: 0, energyZero: 0, vault: 0,
  };
  for (const id of n.projects.done) {
    if (n.projects.disabled.includes(id) || !PBY[id]) continue;
    for (const [k, v] of Object.entries(PBY[id].fx)) if (k !== 'once') m[k] = (m[k] || 0) + v;
  }
  const boons = n.legacy?.boons || [];
  if (boons.includes('seed_reactor')) m.energySustain += 0.25;
  if (boons.includes('seed_foundry')) m.mfgYield += 0.15;
  if (boons.includes('seed_armada')) { m.atk += 0.15; m.def += 0.15; m.vault += 0.2; }
  return m;
}
export const vaultRatio = n => clamp(0.25 + mods(n).vault, 0, 0.9);
const activeOf = (n, t) => n.projects.done.filter(id => PBY[id].t === t && !n.projects.disabled.includes(id)).length;
export const tierAt = (n, t) => { const at = TIERS[t - 1].at; return t === 2 && n.origin === 'forge' ? R(at * 0.85) : at; };
export const riteFor = n => RITES[n.tier < 3 ? n.tier + 1 : 4];
export const hasRite = n => Object.entries(riteFor(n)).every(([k, v]) => n.hold[k].q >= v);
export function tierReady(n) {
  const res = hasRite(n), blocked = n.decState === 'permanent';
  if (n.tier >= 3) return { ap: n.ap >= ASCENSION_AT, proj: activeOf(n, 3) >= PROJECTS_PER_TIER, res, blocked, need: ASCENSION_AT };
  return { ap: n.ap >= tierAt(n, n.tier + 1), proj: activeOf(n, n.tier) >= PROJECTS_PER_TIER, res, blocked: false, need: tierAt(n, n.tier + 1) };
}
const riteLine = r => Object.entries(r).map(([k, v]) => `${v} ${COMMODITIES.find(c => c.id === k).short}`).join(', ');
function payRite(n) { const r = riteFor(n); for (const [k, v] of Object.entries(r)) n.hold[k].q -= v; return riteLine(r); }
function climb(n, events, r = Math.random) {
  for (;;) {
    const t = tierReady(n);
    if (n.tier < 3 && t.ap && t.proj && t.res) {
      const paid = payRite(n);
      n.tier++;
      if (n.dispatchDur == null && n.dispatches < dispatchMax(n.tier)) {
        n.dispatchAt = Date.now();
        n.dispatchDur = rollDispatchMs(r);
      }
      events.push(`${TIERS[n.tier - 1].name} reached: ${TIERS[n.tier - 1].sub}. The ascension rite consumed ${paid}. Larger dispatches and projects open up.`);
      continue;
    }
    if (n.tier === 3 && !n.ascended && t.ap && t.proj && t.res && !t.blocked) {
      const paid = payRite(n); n.ascended = true;
      events.push(`The Third Ascension is complete, fuelled by ${paid}. Your civilization commands a galaxy.`);
      if (n.challenge?.status === 'active') {
        n.challenge.status = 'completed';
        const ch = CYCLE_CHALLENGES.find(c => c.id === n.challenge.id);
        if (ch) events.push(`Cycle Focus completed: ${ch.name}!`);
      }
    }
    return;
  }
}

/* ---------- requirements and drawing ---------- */
const REQ = { 'Economy': 'econ', 'Civil Freedom': 'civil', 'Political Freedom': 'polit', 'Energy Output': 'energy', 'Lumen Income': 'lumen', 'Stability': 'stab', 'Ascension Points': 'ap' };
export function reqMet(n, rq, market) {
  if (rq === 'Always') return true;
  const m = rq.match(/(Economy|Civil Freedom|Political Freedom|Energy Output|Lumen Income|Stability|Ascension Points) (above|below) (\d+)/);
  if (m) { const v = m[1] === 'Ascension Points' ? n.ap : n.stats[REQ[m[1]]]; return m[2] === 'above' ? v > +m[3] : v < +m[3]; }
  if (/(?:tier|Type) (?:2\+|II\+)/i.test(rq)) return n.tier >= 2;
  if (/Civilization in Decadence/i.test(rq)) return n.decState === 'decadent';
  if (/Security threat|Fleet loyalty/.test(rq)) return n.incoming.length > 0 || count(n.fleet) > 0;
  if (/price .* below -15%/.test(rq) && market) return COMMODITIES.some(c => { const h = market.h[c.id]; const a = h[Math.max(0, h.length - 10)]; return h[h.length - 1] < a * 0.85; });
  return null;
}

export function drawIssue(n, data, market, r = Math.random) {
  const recent = new Set(n.recent.slice(-30));
  const due = n.queue.filter(q => q.due <= n.turn).sort((a, b) => a.due - b.due)[0];
  if (due) { n.queue = n.queue.filter(q => q !== due); const i = data.byId.get(due.id); if (i && !recent.has(i.id)) return { id: i.id, follow: true }; }
  const doc = DOCTRINES[n.origin], cur = DOCTRINES[n.doctrine], coolK = new Set(n.recentK.slice(-8)), seen = new Set(n.recent);
  const decOn = inDecadencePhase(n);
  const pool = [];
  for (const t of [1, 2, 3]) {
    if (t > n.tier) continue;
    for (const i of data.byTier[t]) {
      if (seen.has(i.id) || coolK.has(i.k)) continue;
      if (i.c === 'Decadence' && !decOn) continue;
      if (/Civilization in Decadence/i.test(i.rq) && n.decState !== 'decadent') continue;
      let w = t === n.tier ? 1 : 0.25;
      if (i.s === n.home[t]) w *= 3;
      const ok = reqMet(n, i.rq, market);
      w *= ok === true ? (i.rq === 'Always' ? 1 : 2) : ok === false ? 0.15 : 1;
      if (i.c === 'Decadence') {
        w *= n.decState === 'decadent' ? (/Civilization in Decadence/i.test(i.rq) ? 7 : 4) : n.decState === 'strained' ? 2.5 : 1.8;
      }
      if (n.turn < 12 && doc.early.includes(i.k)) w *= 6; else if (cur.early.includes(i.k)) w *= 1.5;
      pool.push([i, w]);
    }
  }
  if (!pool.length) { n.recentK = []; return drawIssue(n, data, market, r); }
  let x = r() * pool.reduce((a, [, w]) => a + w, 0);
  for (const [i, w] of pool) { x -= w; if (x <= 0) return { id: i.id, follow: false }; }
  return { id: pool[pool.length - 1][0].id, follow: false };
}

/* ---------- perks and stat changes ---------- */
const MEGA = new Set(['megastructure', 'stellar_collector', 'keystone_gate']);
export function effectiveDeltas(n, issue, o) {
  const d = Object.fromEntries(DELTA_KEYS.map((k, j) => [k, o.d[j]]));
  let bonusLumen = 0;
  switch (n.doctrine) {
    case 'vigil': if (d.energy < 0) d.energy = R(d.energy * 0.5); if (d.ap > 0) d.ap = R(d.ap * 0.8); break;
    case 'forge': if (d.stab < 0) d.stab = R(d.stab * 1.25); if (MEGA.has(issue.k) && d.lumen < 0) d.lumen = R(d.lumen * 0.8); break;
    case 'commons': if (d.civil > 0 || d.polit > 0) d.stab += 2; if (issue.c === 'Science') d.ap += 3; break;
    case 'wayfare': d.stab = R(d.stab * 1.3); if (issue.c === 'Colonization') bonusLumen = 40 * n.tier; break;
  }
  if (d.ap > 0 && n.legacy?.boons?.includes('seed_accord')) d.ap = R(d.ap * 1.15);
  return { d, bonusLumen };
}
// Diminishing returns: gains shrink near 100, losses shrink near 0.
export const dim = (s, d) => d > 0 ? d * (1.25 - 0.75 * s / 100) : d * (0.5 + 0.75 * s / 100);
export function projected(n, d) { const out = {}; for (const k of SK) out[k] = r1(dim(n.stats[k], d[k])); out.ap = d.ap; return out; }

// Advisors: each backs the option best for what they care about.
export const ADVISORS = [
  { k: 'treasurer', name: 'Treasurer', keys: ['econ', 'lumen'] },
  { k: 'speaker', name: 'Speaker', keys: ['civil', 'polit'] },
  { k: 'marshal', name: 'Marshal', keys: ['stab', 'energy'] },
];
export function advise(n, issue) {
  const ds = issue.o.map(o => effectiveDeltas(n, issue, o).d);
  return ADVISORS.map(a => { let best = 0, bv = -1e9; ds.forEach((d, j) => { const v = a.keys.reduce((s, k) => s + d[k], 0); if (v > bv) { bv = v; best = j; } }); return { ...a, pick: best }; });
}

export function axes(s) { return { hub: clamp((50 - (s.civil + s.polit) / 2) * 2, -100, 100), exp: clamp((s.econ - s.stab) * 2, -100, 100) }; }
export function doctrineOf(s, band = 20) {
  const { hub, exp } = axes(s);
  if (Math.abs(hub) <= band && Math.abs(exp) <= band) return 'concord';
  return hub >= 0 ? (exp < 0 ? 'vigil' : 'forge') : (exp < 0 ? 'commons' : 'wayfare');
}

export function decadenceEffect(n, issue, o) {
  if (Array.isArray(o.dec)) return { trust: o.dec[0], dec: o.dec[1], fate: o.fate || null };
  if (!inDecadencePhase(n)) return { trust: 0, dec: 0, fate: null };
  const { d } = effectiveDeltas(n, issue, o);
  let trust = 0, dec = 0;
  if (d.civil <= -3 || d.polit <= -3) { trust -= 2; dec += 2; }
  else if (d.civil >= 3 || d.polit >= 3) { trust += 2; dec -= 1; }
  if (d.lumen >= 3 && d.stab <= -2) { trust -= 2; dec += 3; }
  else if (d.stab >= 2 && (d.ap >= 4 || d.energy >= 2)) { trust += 1; dec -= 1; }
  return { trust, dec, fate: null };
}

/* ---------- economy per turn ---------- */
const decIncomeMod = n => n.decState === 'permanent' ? 0.75 : n.decState === 'decadent' ? 0.8 : 1;
const decApMod = n => n.decState === 'permanent' ? 0.6 : n.decState === 'decadent' ? 0.65 : 1;
export const upkeep = n => TYPES.reduce((a, t) => a + n.fleet[t] * SHIPS[t].upkeep, 0);
export const vassalTributeLm = n => (n.rivals || []).filter(rv => rv.status === 'vassal').length * 120 * n.tier;
export const federatedAP = n => (n.rivals || []).filter(rv => rv.status === 'federated').length * 2;
export const grossIncome = n => R(n.stats.lumen * 1.5 * n.tier * (n.doctrine === 'commons' ? 0.9 : 1) * (1 + mods(n).income) * (n.blockadeUntil > n.turn ? 0.7 : 1) * decIncomeMod(n)) + vassalTributeLm(n);
export const incomePerTurn = n => grossIncome(n) - upkeep(n);
export const passiveAP = n => {
  const base = R(n.stats.energy / 10 * n.tier * (n.doctrine === 'vigil' ? 0.8 : 1) * decApMod(n)) + mods(n).apTurn + federatedAP(n);
  return n.legacy?.boons?.includes('seed_accord') ? R(base * 1.15) : base;
};
export const gridPower = n => Math.floor(n.stats.energy / 4);
export const siteLevels = n => n.sites.reduce((a, x) => a + x.lvl, 0);
export const efficiency = n => Math.min(1, gridPower(n) / (siteLevels(n) || 1));
export function output(n) {
  const out = Object.fromEntries(COMMODITIES.map(c => [c.id, 0])), eff = efficiency(n), tb = 1 + 0.5 * (n.tier - 1);
  for (const x of n.sites) out[x.type] += EXTRACTORS[x.type].out * x.lvl * tb * (x.type === homeProd(n) ? 1 + HOME_BONUS : 1) * eff;
  out[homeProd(n)] += mods(n).prod;
  for (const k in out) out[k] = out[k] > 0 ? Math.max(1, R(out[k])) : 0;
  return out;
}
export const production = n => output(n)[homeProd(n)];
export const fee = n => Math.max(0, (n.doctrine === 'wayfare' ? WAYFARE_FEE : BASE_FEE) + mods(n).fee);
export const blockaded = n => n.blockadeUntil > n.turn;
function addStock(n, id, q, cost = 0) { const h = n.hold[id]; h.cost = (h.cost * h.q + cost * q) / (h.q + q || 1); h.q += q; }

/* ---------- what each decision costs or pays ---------- */
// Every option moves resources. Freedom, stability and progress cost Lumen to implement;
// economic options pay out. Commodity shocks commit or release stock, energy burns Helium-3,
// military measures use Alloys, big science uses Antimatter. All scale with tier.
export function optionCost(n, issue, o) {
  const { d } = effectiveDeltas(n, issue, o), t = n.tier, pos = x => Math.max(0, x);
  let lm = t * (20 * d.lumen + 8 * d.econ - 6 * (pos(d.civil) + pos(d.polit) + pos(d.stab)) - 3 * pos(d.ap) / t);
  lm = R(lm / 5) * 5;
  if (Math.abs(lm) < 15 * t) lm = -15 * t; // nothing is free: at least the cost of carrying it out
  const c = { lm };
  const add = (k, v) => { if (v) c[k] = (c[k] || 0) + v; };
  if (o.c && o.p) {
    const id = COMM_BY_NAME[o.c], cm = CBY[id];
    const u = cm?.cat === 'product'
      ? Math.max(1, Math.min(3 * t, Math.ceil((Math.abs(o.p) / 4) * (150 / cm.base) * t)))
      : Math.ceil(Math.abs(o.p) / 4) * t;
    add(id, o.p > 0 ? -u : u);
  }
  if (d.energy > 0) add('he3', -Math.ceil(d.energy / 3) * t); else if (d.energy < 0) add('he3', Math.ceil(-d.energy / 4) * t);
  if ((issue.c === 'Military' || issue.c === 'Security') && d.stab > 0) add('alloy', -2 * t);
  if (issue.c === 'Science' && d.ap >= 5) add('anti', -t);
  return c;
}
// What you are missing to carry an option out ([] when affordable).
export function shortfall(n, c) {
  const miss = [];
  if (c.lm < 0 && n.treasury < -c.lm) miss.push(`${R(-c.lm - n.treasury)} Lumen`);
  for (const x of COMMODITIES) if (c[x.id] < 0 && n.hold[x.id].q < -c[x.id]) miss.push(`${-c[x.id] - n.hold[x.id].q} ${x.short}`);
  return miss;
}
export const emergency = (n, issue) => issue.o.every(o => shortfall(n, optionCost(n, issue, o)).length);

export const rollDispatchMs = (r = Math.random) =>
  Math.min(DISPATCH_MAX_MS, DISPATCH_MIN_MS + Math.floor(r() * (DISPATCH_MAX_MS - DISPATCH_MIN_MS + 1)));

export const dispatchCap = n => dispatchMax(n?.tier);

export function syncDispatches(n, now = Date.now(), r = Math.random) {
  const cap = dispatchMax(n.tier);
  n.dispatches ??= cap;
  n.dispatchAt ??= now;
  if (n.dispatches >= cap) {
    n.dispatches = cap;
    n.dispatchAt = now;
    n.dispatchDur = null;
    return 0;
  }
  if (typeof n.dispatchDur !== 'number' || n.dispatchDur < DISPATCH_MIN_MS || n.dispatchDur > DISPATCH_MAX_MS) {
    n.dispatchDur = rollDispatchMs(r);
  }
  let gained = 0;
  while (n.dispatches < cap && now - n.dispatchAt >= n.dispatchDur) {
    n.dispatchAt += n.dispatchDur;
    n.dispatches++;
    gained++;
    n.dispatchDur = n.dispatches < cap ? rollDispatchMs(r) : null;
  }
  if (n.dispatches >= cap) {
    n.dispatches = cap;
    n.dispatchAt = now;
    n.dispatchDur = null;
  }
  return gained;
}
export function nextDispatchIn(n, now = Date.now(), r = Math.random) {
  syncDispatches(n, now, r);
  if (n.dispatches >= dispatchMax(n.tier)) return 0;
  return Math.max(0, n.dispatchAt + n.dispatchDur - now);
}

/* ---------- a decision ---------- */
// Returns a report. The caller applies report.shocks to the market.
export function decide(n, data, optIdx, r = Math.random, bypass = false) {
  const now = Date.now();
  syncDispatches(n, now, r);
  if (!bypass && n.dispatches <= 0) throw new Error('No dispatches ready yet. Check the Market or Build tabs, or toggle Beta bypass.');
  const issue = data.byId.get(n.issue.id), o = issue.o[optIdx];
  const { d, bonusLumen } = effectiveDeltas(n, issue, o);
  const cost = optionCost(n, issue, o), miss = shortfall(n, cost), decree = miss.length > 0;
  if (decree && !emergency(n, issue)) throw new Error(`You can't afford that: you need ${miss.join(', ')} more.`);
  if (!bypass) {
    const cap = dispatchMax(n.tier);
    if (n.dispatches >= cap) {
      n.dispatchAt = now;
      n.dispatchDur = rollDispatchMs(r);
    }
    n.dispatches = Math.max(0, n.dispatches - 1);
  }
  n.treasury = r1(decree ? Math.max(0, n.treasury + cost.lm) : n.treasury + cost.lm);
  for (const c of COMMODITIES) { const v = cost[c.id] || 0; if (v > 0) addStock(n, c.id, v); else if (v < 0) n.hold[c.id].q = Math.max(0, n.hold[c.id].q + v); }
  if (decree) { d.stab -= 4; d.polit -= 2; }
  const before = { ...n.stats, ap: n.ap }, applied = projected(n, d);
  for (const k of SK) n.stats[k] = clamp(r1(n.stats[k] + applied[k]), 0, 100);
  n.ap = Math.max(0, n.ap + d.ap);
  n.treasury += bonusLumen;
  const rep = { issueId: issue.id, title: issue.ti, choice: o.x, outcome: o.q, d: applied, bonusLumen, cost, events: decree ? [`Emergency decree: you lacked ${miss.join(', ')}, so the order was forced through. Stability and Political Freedom suffer.`] : [], shocks: [] };
  if (decree && n.challenge?.id === 'austere' && n.challenge.status === 'active') {
    n.challenge.status = 'failed';
    rep.events.push('Cycle Focus failed: forced an Emergency Decree under Zero Decrees.');
  }
  if (inDecadencePhase(n) || Array.isArray(o.dec)) {
    const de = decadenceEffect(n, issue, o);
    const trustDelta = de.trust + (decree ? -4 : 0), decDelta = de.dec + (decree ? 4 : 0);
    n.civicTrust = clamp(r1((n.civicTrust ?? 65) + trustDelta), 0, 100);
    n.decadence = clamp(r1((n.decadence ?? 0) + decDelta), 0, 100);
    rep.dec = { trust: trustDelta, dec: decDelta, fate: de.fate };
  }
  if (o.c && o.p) rep.shocks.push({ id: COMM_BY_NAME[o.c], pct: o.p, name: o.c, text: `${issue.ti}: ${o.c} ${o.p > 0 ? '+' : ''}${o.p}%` });
  const recentF = new Set(n.recent.slice(-30));
  if (o.f && !recentF.has(o.f) && !n.queue.some(q => q.id === o.f)) { n.queue.push({ id: o.f, due: n.turn + 1 + Math.floor(r() * 3) }); rep.follow = data.byId.get(o.f)?.ti; }
  n.recent.push(issue.id); if (n.recent.length > 300) n.recent.shift();
  n.recentK.push(issue.k); if (n.recentK.length > 20) n.recentK.shift();
  recordDispatchContacts(n, issue, o.x, n.turn + 1);
  log(n, `${issue.ti}: ${o.x}`, 'decision');
  endTurn(n, rep, r, data);
  n.last = rep; n.issue = null;
  return rep;
}

const CONTACT_FIRST_RE = /\b(Maren|Taveth|Ilsa|Corin|Odalys|Brannoch|Yuki|Idris|Sefa|Joren|Lyra|Kaito|Amara|Dov|Nessa|Rook|Imani|Tomas|Vesper|Anselm)\s+(Okoye|Tal|Voss|Reyes|Halden|Ruun|Castellan|Imura|Brandt|Adeyemi|Quill|Navarro|Strand|Oyelaran|Mbeki|Sorrel|Kovac)\b/g;
const CONTACT_PLACE_RE = /\b[Tt]he\s+(?:world of [A-Z][a-z]+|[A-Z][a-z]+\s+(?:system|Reach))\b/g;
const CONTACT_ORG_RE = /\b[Tt]he\s+[A-Z][a-z]+\s+(?:Concord|Dominion|League|Combine|Protectorate|Syndicate|Guild|Union|Cartel|Assembly|Fellowship|Consortium)\b|\b(?:[Tt]he\s+)?(?:Church of the Second Dawn|Nostalgia League|Ascension Council|Ministry of Gates)\b/g;

function recordDispatchContacts(n, issue, choiceLabel, turn) {
  n.contacts ??= {};
  const txt = `${issue.ti} ${issue.p}`;
  const places = [...(txt.match(CONTACT_PLACE_RE) || [])].map(s => s.replace(/^The\s+/, 'the '));
  const orgs = [...(txt.match(CONTACT_ORG_RE) || [])].map(s => s.replace(/^The\s+/, 'the ').replace(/^the (Church|Nostalgia|Ascension|Ministry)/, '$1'));
  const place = places[0] || '', org = orgs[0] || '';
  const upsert = (kind, name, extra = {}) => {
    const k = `${kind}:${name.toLowerCase().replace(/^the\s+/, '')}`;
    const prev = n.contacts[k];
    n.contacts[k] = {
      kind,
      name,
      role: extra.role || prev?.role || '',
      org: extra.org || prev?.org || '',
      place: extra.place || prev?.place || '',
      firstTurn: prev?.firstTurn || turn,
      lastTurn: turn,
      count: (prev?.count || 0) + 1,
      lastIssue: issue.ti,
      lastChoice: choiceLabel,
    };
  };
  for (const m of txt.matchAll(CONTACT_FIRST_RE)) upsert('person', m[0], { org, place });
  for (const o of orgs) upsert('faction', o, { place });
  for (const p of places) upsert('place', p);
  const keys = Object.keys(n.contacts);
  if (keys.length > 60) {
    keys.sort((a, b) => (n.contacts[a].lastTurn || 0) - (n.contacts[b].lastTurn || 0));
    for (const drop of keys.slice(0, keys.length - 60)) delete n.contacts[drop];
  }
}

function endTurn(n, rep, r, data) {
  n.turn++;
  const m = mods(n), s = n.stats;
  // linked stats
  const T = 50 + 0.3 * (s.econ - 50) - 0.2 * Math.abs(s.civil - s.polit) - (s.energy < 30 ? 10 : 0);
  s.stab = clamp(r1(s.stab + (T - s.stab) * 0.08 * (m.pull ? 2 : 1)), 0, 100);
  if (n.turn % 2 === 0 && n.tier > 1 && !m.energyZero) {
    const drain = r1((n.tier - 1) * Math.max(0, 1 - m.energySustain));
    if (drain > 0) s.energy = clamp(r1(s.energy - drain), 0, 100);
  }
  if (Math.abs(s.econ - s.lumen) > 15) s.lumen = clamp(s.lumen + Math.sign(s.econ - s.lumen), 0, 100);
  // income, production, manufacturing, AP
  rep.income = incomePerTurn(n); n.treasury = r1(n.treasury + rep.income);
  rep.prod = output(n); for (const [k, q] of Object.entries(rep.prod)) if (q) addStock(n, k, q);
  for (const rv of (n.rivals || []).filter(x => x.status === 'vassal')) addStock(n, rv.prod, 2 * n.tier);
  rep.mfg = {};
  for (const id of Object.keys(PLANTS)) {
    const st = n.plants?.[id];
    if (!st || st.lvl < 1 || !st.auto) continue;
    const batches = safeAutoBatches(n, id);
    if (batches > 0) {
      const info = {};
      if (!manufacture(n, id, batches, true, info)) rep.mfg[id] = info.produced;
    }
  }
  const fuel = Math.ceil(count(n.fleet) / FUEL_PER_SHIPS), starved = fuel > n.hold.he3.q;
  n.hold.he3.q = Math.max(0, n.hold.he3.q - fuel); rep.fuel = fuel;
  if (starved && !n.fuelStarved) rep.events.push('Your fleet is out of Helium-3 fuel: attack and defence drop by a quarter until you restock.');
  n.fuelStarved = starved;
  for (const sg of n.sieges.filter(x => x.until > n.turn)) addStock(n, sg.prod, sg.q);
  n.sieges = n.sieges.filter(x => x.until > n.turn);
  rep.passive = passiveAP(n); n.ap += rep.passive;
  if (n.treasury < 0 && count(n.fleet)) {
    for (const t of TYPES) n.fleet[t] = Math.floor(n.fleet[t] * 0.9);
    rep.events.push('Unpaid crews desert: you lose a tenth of your fleet. Keep the treasury above zero.');
  }
  // projects
  const b = n.projects.building;
  if (b && --b.left <= 0) {
    const p = PBY[b.id]; n.projects.done.push(p.id); n.projects.building = null;
    for (const [k, v] of Object.entries(p.fx.once || {})) s[k] = clamp(s[k] + v, 0, 100);
    rep.events.push(`${p.name} is complete. ${p.desc}.`);
  }
  // post-ascension Long Dawn crises
  if (n.ascended) {
    if (n.crisis && n.turn > n.crisis.deadline) {
      const cr = LONG_DAWN_CRISES.find(x => x.id === n.crisis.id);
      n.crisis = null;
      s.stab = clamp(r1(s.stab - 6), 0, 100);
      n.civicTrust = clamp(r1((n.civicTrust ?? 65) - 5), 0, 100);
      n.decadence = clamp(r1((n.decadence ?? 0) + 8), 0, 100);
      rep.events.push(`Crisis unattended (${cr?.title || 'Long Dawn'}): hesitation eroded Stability and Civic Trust.`);
    } else if (!n.crisis && n.turn % 9 === 0) {
      const cr = LONG_DAWN_CRISES[Math.floor(r() * LONG_DAWN_CRISES.length)];
      n.crisis = { id: cr.id, started: n.turn, deadline: n.turn + 5 };
      rep.events.push(`Long Dawn Crisis: ${cr.title} — respond from the Council banner within 5 turns.`);
    }
  }
  // federated Accord summits
  const fedRivals = (n.rivals || []).filter(rv => rv.status === 'federated');
  if (n.summit && n.turn > n.summit.deadline) {
    n.summit = null;
  } else if (!n.summit && !n.crisis && fedRivals.length > 0 && n.turn % 7 === 0) {
    const sm = ACCORD_SUMMITS[Math.floor(r() * ACCORD_SUMMITS.length)];
    const partner = fedRivals[Math.floor(r() * fedRivals.length)];
    n.summit = { id: sm.id, rv: partner.name, started: n.turn, deadline: n.turn + 5 };
    rep.events.push(`Accord Summit: ${partner.name} proposes "${sm.title}" on the Council banner.`);
  }
  // doctrine drift
  const before = n.doctrine; n.doctrine = doctrineOf(s);
  if (n.doctrine !== before) rep.events.push(`Your people drift toward ${DOCTRINES[n.doctrine].name}. Its perk and weakness now apply.`);
  // decadence & civic trust (late mid-game to late game)
  if (inDecadencePhase(n)) {
    if (!n.decSeenPhase) {
      n.decSeenPhase = true;
      rep.events.push('Approaching Type III: Civic Trust and Decadence now measure your institutional health. Guard against corruption, stagnation, and short-term indulgence.');
    }
    if (n.decState !== 'permanent') {
      let tDrift = 0, dDrift = 0;
      if (s.polit < 35 || s.civil < 35 || Math.abs(s.civil - s.polit) > 30) tDrift -= 1.5;
      if (n.civicTrust < 45) dDrift += 1.5;
      if (s.econ < 40 || s.stab < 40 || s.energy < 35) dDrift += 1.5;
      const hasIndustry = Object.values(n.plants || {}).some(x => x.lvl > 0) || n.projects.done.length >= 2;
      if (n.civicTrust >= 65 && s.stab >= 55 && s.econ >= 55 && hasIndustry) { tDrift += 0.5; dDrift -= 1.5; }
      n.civicTrust = clamp(r1(n.civicTrust + tDrift), 0, 100);
      n.decadence = clamp(r1(n.decadence + dDrift), 0, 100);
      const fate = rep.dec?.fate;
      if (fate === 'fatal' || n.decadence >= DECADENCE_PERMANENT_AT) {
        n.decState = 'permanent'; n.decadence = 100;
        rep.events.push('Permanent Decadence: institutional rot and cynicism have locked in. The Third Ascension is now sealed.');
        if (n.challenge?.id === 'pure_civic' && n.challenge.status === 'active') { n.challenge.status = 'failed'; rep.events.push('Cycle Focus failed: Pure Civic Flame broken by Decadence.'); }
      } else if (n.decState === 'decadent') {
        n.decTurns = n.decadence >= 80 ? (n.decTurns || 0) + 1 : Math.max(0, (n.decTurns || 0) - 1);
        if (n.decTurns >= 8) {
          n.decState = 'permanent'; n.decadence = 100;
          rep.events.push('Permanent Decadence: prolonged stagnation has ossified your civilization beyond recovery.');
        } else if ((n.decadence < DECADENCE_RECOVER_AT && n.civicTrust >= DECADENCE_TRUST_MIN) || (fate === 'grace' && n.decadence < 50 && n.civicTrust >= 55)) {
          n.decState = 'recovered'; n.decTurns = 0; n.ap += 40;
          rep.events.push('Saving Grace realized: hard institutional reforms restored Civic Trust and lifted your civilization out of Decadence (+40 AP).');
        }
      } else if (n.decadence >= DECADENCE_FALL_AT) {
        n.decState = 'decadent'; n.decTurns = 0;
        rep.events.push('Your civilization has fallen into Decadence! AP gain, Lumen income, industry, and fleet morale suffer. Hard institutional reforms may still pull you back from the brink.');
        if (n.challenge?.id === 'pure_civic' && n.challenge.status === 'active') { n.challenge.status = 'failed'; rep.events.push('Cycle Focus failed: Pure Civic Flame broken by Decadence.'); }
        const sg = ['saving_grace_compact', 'saving_grace_tribunal', 'saving_grace_renewal']
          .map(k => data?.byTier?.[n.tier]?.find(x => x.k === k && !n.recent.includes(x.id))).filter(Boolean);
        if (sg.length && !n.queue.some(q => sg.some(x => x.id === q.id))) {
          const pickSg = sg[Math.floor(r() * sg.length)];
          n.queue.push({ id: pickSg.id, due: n.turn + 1 });
        }
      } else if (n.decadence >= DECADENCE_RECOVER_AT && n.decState !== 'strained') {
        n.decState = 'strained';
        rep.events.push('Warning: Decadence is rising in your institutions. Rebuild Civic Trust before crossing the threshold.');
      } else if (n.decadence < 25 && n.decState === 'strained') {
        n.decState = 'vigorous';
      }
    }
  }
  // collapse: a setback, not a loss
  if (s.stab <= 5) {
    const lost = R(Math.max(0, n.treasury) * 0.2); n.treasury -= lost; s.stab = 25;
    const live = n.projects.done.filter(id => !n.projects.disabled.includes(id));
    let extra = '';
    if (live.length) { const id = live[Math.floor(r() * live.length)]; n.projects.disabled.push(id); extra = ` Rioters wreck the ${PBY[id].name}; repair it in Projects.`; }
    rep.events.push(`Order collapses. Riots cost ${lost} Lumen.${extra}`);
  }
  // war
  rivalsTurn(n, rep, r);
  resolveArrivals(n, rep, r);
  climb(n, rep.events, r);
  for (const e of rep.events) log(n, e, 'event');
}

export function log(n, text, kind) { n.log.unshift({ t: n.turn, text, kind }); n.log = n.log.slice(0, 80); }

/* ---------- trading and funding ---------- */
export function canTrade(n, id, qty, q) {
  if (blockaded(n)) return 'Your gates are blockaded. Trading reopens when the blockade lifts.';
  if (qty > 0 && q.cost > n.treasury) return 'Not enough Lumen.';
  if (qty < 0 && n.hold[id].q < -qty) return 'You don’t hold that many units.';
  return '';
}
export function settle(n, id, qty, q) {
  const h = n.hold[id];
  if (qty > 0) { h.cost = (h.cost * h.q + q.cost) / (h.q + qty); h.q += qty; } else { h.q += qty; if (h.q <= 0) { h.q = 0; h.cost = 0; } }
  n.treasury = r1(n.treasury - q.cost);
  log(n, `${qty > 0 ? 'Bought' : 'Sold'} ${Math.abs(qty)} ${COMMODITIES.find(c => c.id === id).name} at ${q.avg} Lumen`, 'trade');
}
export const fundAnti = (n, pts) => Math.ceil(pts / 10) * AP_ANTI_PER_10 * n.tier;
export function fundAP(n, pts) {
  const cost = pts * AP_COST * n.tier, anti = fundAnti(n, pts);
  if (cost > n.treasury) return 'Not enough Lumen.';
  if (anti > n.hold.anti.q) return `Needs ${anti} Antimatter Cells.`;
  n.treasury -= cost; n.hold.anti.q -= anti; n.ap += pts; log(n, `Funded ${pts} Ascension Points for ${cost} Lumen and ${anti} Antimatter`, 'fund');
  const ev = []; climb(n, ev); ev.forEach(e => log(n, e, 'event'));
  return '';
}

/* ---------- projects ---------- */
export const projectById = id => PBY[id];
function payable(n, cost, mult = 1) {
  if ((cost.lm || 0) * mult > n.treasury) return 'Not enough Lumen.';
  for (const c of COMMODITIES) if ((cost[c.id] || 0) * mult > n.hold[c.id].q) return `Not enough ${c.name}.`;
  return '';
}
function pay(n, cost, mult = 1) { n.treasury = r1(n.treasury - (cost.lm || 0) * mult); for (const c of COMMODITIES) n.hold[c.id].q -= Math.ceil((cost[c.id] || 0) * mult); }
export function projectStatus(n, p) {
  if (n.projects.disabled.includes(p.id)) return 'disabled';
  if (n.projects.done.includes(p.id)) return 'done';
  if (n.projects.building?.id === p.id) return 'building';
  if (p.t === 4 && !n.ascended) return 'locked';
  if (p.t <= 3 && p.t > n.tier) return 'locked';
  return 'available';
}
export function canBuild(n, p) {
  if (p.t === 4 && !n.ascended) return 'Complete Third Ascension first.';
  if (p.t <= 3 && p.t > n.tier) return `Unlocks at ${TIERS[p.t - 1].name}.`;
  if (n.projects.building) return 'Another project is already under construction.';
  return payable(n, p.cost);
}
export function build(n, id) {
  const p = PBY[id], err = canBuild(n, p); if (err) return err;
  pay(n, p.cost); n.projects.building = { id, left: p.turns };
  log(n, `Construction begins: ${p.name} (${p.turns} turns)`, 'project'); return '';
}
export function repair(n, id) {
  const p = PBY[id], cost = { lm: R(p.cost.lm * 0.4) };
  const err = payable(n, cost); if (err) return err;
  pay(n, cost); n.projects.disabled = n.projects.disabled.filter(x => x !== id);
  log(n, `${p.name} repaired`, 'project'); return '';
}

/* ---------- fleets ---------- */
export const fleetCap = n => R((20 + 10 * n.tier) * (1 + mods(n).cap));
export const inTransit = n => n.missions.reduce((a, m) => a + count(m.ships), 0);
export function shipCost(n, t) {
  const c = { ...SHIPS[t].cost };
  if ((n.doctrine === 'forge' && t === 'dread') || (n.doctrine === 'wayfare' && t === 'raider')) c.lm = R(c.lm * 0.8);
  return c;
}
export function canBuy(n, t, q) {
  if (!mods(n).yard) return 'Build a Naval Yard first.';
  if (count(n.fleet) + inTransit(n) + q > fleetCap(n)) return `Fleet cap is ${fleetCap(n)} ships.`;
  return payable(n, shipCost(n, t), q);
}
export function buyShips(n, t, q) { const err = canBuy(n, t, q); if (err) return err; pay(n, shipCost(n, t), q); n.fleet[t] += q; log(n, `Commissioned ${q} ${SHIPS[t].name}${q > 1 ? 's' : ''}`, 'fleet'); return ''; }

export const homeGuard = n => ({ raider: 2 * n.tier, lancer: 2 * n.tier, dread: 0 });
export const power = n => R(n.ap + strength(n.fleet) * 3);
export const rivalPower = rv => R(rv.ap + strength(rv.fleet) * 3);
const fuelMod = n => n.fuelStarved ? 0.75 : 1;
const decCombatMod = n => n.decState === 'permanent' ? 0.8 : n.decState === 'decadent' ? 0.85 : 1;
export function attackMod(n) { return (1 + mods(n).atk) * morale(n.stats.stab) * fuelMod(n) * decCombatMod(n); }
export function defenceMod(n) { return (1.1 + mods(n).def + (n.doctrine === 'vigil' ? 0.25 : 0)) * morale(n.stats.stab) * fuelMod(n) * decCombatMod(n); }
const rivalMorale = rv => 0.75 + clamp(55 + rv.ap / 100, 0, 100) / 200;

export function canLaunch(n, rv, kind, ships) {
  if (!mods(n).yard) return 'Build a Naval Yard first.';
  if (rv.status === 'federated') return `${rv.name} is a federated Accord member.`;
  if (rv.status === 'vassal') return `${rv.name} already pays tributary dues.`;
  if (rv.status === 'pact' && rv.pactUntil > n.turn) return `Non-aggression pact active until turn ${rv.pactUntil}.`;
  if (!count(ships)) return 'Choose at least one ship.';
  for (const t of TYPES) if ((ships[t] || 0) > n.fleet[t]) return 'You don’t have those ships at home.';
  if (kind === 'siege' && (n.tier < 2 || !mods(n).siege)) return 'Sieges need Type II and Fleet Command.';
  const P = power(n), Q = rivalPower(rv);
  if (Q < P * 0.5) return `${rv.name} is too weak to attack (power ${Q} vs your ${P}).`;
  if (Q > P * 2) return `${rv.name} is out of your league (power ${Q} vs your ${P}).`;
  const fuel = Math.ceil(count(ships) * 0.25);
  if (n.hold.he3.q < fuel) return `Needs ${fuel} Helium-3 for fuel.`;
  return '';
}
export function launch(n, rvId, kind, ships) {
  const rv = n.rivals.find(x => x.id === rvId), err = canLaunch(n, rv, kind, ships); if (err) return err;
  n.hold.he3.q -= Math.ceil(count(ships) * 0.25);
  for (const t of TYPES) n.fleet[t] -= ships[t] || 0;
  const eta = Math.max(1, 2 + mods(n).travel);
  n.missions.push({ rv: rvId, kind, ships: { raider: ships.raider || 0, lancer: ships.lancer || 0, dread: ships.dread || 0 }, arrive: n.turn + eta });
  rv.hostility = clamp(rv.hostility + 25, 0, 100);
  if (n.stats.civil > 60) n.stats.stab = clamp(n.stats.stab - 2, 0, 100);
  if (n.challenge?.id === 'pacifist' && n.challenge.status === 'active') {
    n.challenge.status = 'failed';
    log(n, 'Cycle Focus failed: offensive fleet launched under Accord Pacifist.', 'event');
  }
  log(n, `Fleet launched: ${kind} on ${rv.name} with ${fleetLine(ships)}, arriving in ${eta} turn${eta > 1 ? 's' : ''}`, 'fleet');
  return '';
}

/* ---------- rivals & diplomacy ---------- */
export const pactCost = (n, rv) => ({ lm: 450 * n.tier, [rv.prod]: 6 * n.tier });
export function canPact(n, rv) {
  if (rv.status === 'federated') return 'Already federated.';
  if (rv.status === 'vassal') return 'Already a vassal.';
  if (rv.status === 'pact' && rv.pactUntil > n.turn) return `Pact active until turn ${rv.pactUntil}.`;
  return payable(n, pactCost(n, rv));
}
export function signPact(n, rvId) {
  const rv = n.rivals.find(x => x.id === rvId);
  if (!rv) return 'Unknown faction.';
  const err = canPact(n, rv); if (err) return err;
  pay(n, pactCost(n, rv));
  rv.status = 'pact'; rv.pactUntil = n.turn + 10; rv.hostility = Math.max(0, rv.hostility - 25);
  log(n, `Signed a 10-turn non-aggression pact with ${rv.name}.`, 'fleet');
  return '';
}
export const federateCost = () => ({ lm: 4500, cryo: 3, core: 2 });
export function canFederate(n, rv) {
  if (n.tier < 3 && !n.ascended) return 'Requires Type III.';
  if (rv.status === 'federated') return 'Already federated.';
  if (rv.hostility > 35) return `Lower hostility to 35 or below first (currently ${Math.round(rv.hostility)}).`;
  if ((n.civicTrust ?? 65) < 60) return 'Needs 60+ Civic Trust.';
  return payable(n, federateCost());
}
export function federate(n, rvId) {
  const rv = n.rivals.find(x => x.id === rvId);
  if (!rv) return 'Unknown faction.';
  const err = canFederate(n, rv); if (err) return err;
  pay(n, federateCost());
  rv.status = 'federated'; rv.hostility = 0; n.ap += 25;
  log(n, `${rv.name} joined your Galactic Accord (+25 AP, +2 AP/turn).`, 'event');
  return '';
}
export const subjugateCost = () => ({ he3: 20 });
export function canSubjugate(n, rv) {
  if (n.tier < 3 && !n.ascended) return 'Requires Type III.';
  if (!mods(n).yard) return 'Build a Naval Yard first.';
  if (rv.status === 'vassal' || rv.status === 'federated') return 'Already aligned.';
  const P = power(n), Q = rivalPower(rv);
  if (P < Q * 1.35) return `Needs 1.35× their power (${R(Q * 1.35)} vs your ${P}).`;
  return payable(n, subjugateCost());
}
export function subjugate(n, rvId) {
  const rv = n.rivals.find(x => x.id === rvId);
  if (!rv) return 'Unknown faction.';
  const err = canSubjugate(n, rv); if (err) return err;
  pay(n, subjugateCost());
  rv.status = 'vassal'; rv.hostility = 0; n.ap += 15;
  log(n, `${rv.name} swore tributary fealty (+15 AP, steady Lumen & ${CBY[rv.prod].short}).`, 'event');
  return '';
}

function rivalsTurn(n, rep, r) {
  const capScale = n.tier === 1 ? 1.4 : n.tier === 2 ? 2.4 : 3.4;
  const scale = Math.min(capScale, 1 + n.turn / 75);
  const maxRivalCap = R(fleetCap(n) * (n.tier === 1 ? 0.9 : 1.15));
  for (const rv of n.rivals) {
    if (rv.status === 'pact' && rv.pactUntil <= n.turn) {
      rv.status = 'hostile';
      rep.events.push(`Your non-aggression pact with ${rv.name} has expired.`);
    }
    rv.ap += R((4 + rv.agg * 2) * scale);
    rv.treasury += R(60 * scale); rv.stock += 2;
    const baseCap = R((12 + 8 * n.tier) * (0.8 + rv.agg / 3));
    const rcap = Math.min(maxRivalCap, baseCap);
    if (count(rv.fleet) < rcap) {
      if (r() < 0.35 * rv.agg) rv.fleet.raider++;
      if (r() < 0.22 * rv.agg) rv.fleet.lancer++;
      if (n.tier >= 2 && r() < 0.04 * rv.agg * scale) rv.fleet.dread++;
    }
    rv.hostility = clamp(rv.hostility - 1, 0, 100);
    if (rv.status === 'federated' || rv.status === 'vassal' || (rv.status === 'pact' && rv.pactUntil > n.turn)) continue;
    const can = n.turn > PROTECT_TURNS && n.turn >= n.shieldUntil && rv.calmUntil <= n.turn && !n.incoming.some(x => x.rv === rv.id);
    if (can && r() < 0.025 + rv.hostility / 900 && count(rv.fleet) >= 3) {
      const ships = Object.fromEntries(TYPES.map(t => [t, Math.ceil(rv.fleet[t] * (0.4 + r() * 0.3))]));
      for (const t of TYPES) rv.fleet[t] -= ships[t];
      const kind = n.tier >= 2 && r() < 0.15 ? 'siege' : r() < 0.3 ? 'blockade' : 'raid';
      const eta = n.doctrine === 'commons' ? 3 : 2;
      n.incoming.push({ rv: rv.id, kind, ships, arrive: n.turn + eta });
      rep.events.push(`Warning: ${rv.name} has launched a ${kind} with ${fleetLine(ships)}. It arrives in ${eta} turns.`);
    }
  }
}

function report(n, title, lines, win) { n.reports.unshift({ t: n.turn, title, lines, win }); n.reports = n.reports.slice(0, 20); }

function resolveArrivals(n, rep, r) {
  // rival fleets reaching you
  for (const inc of n.incoming.filter(x => x.arrive <= n.turn)) {
    const rv = n.rivals.find(x => x.id === inc.rv), guard = homeGuard(n);
    const def = Object.fromEntries(TYPES.map(t => [t, n.fleet[t] + guard[t]]));
    const res = battle(inc.ships, def, { attMod: rivalMorale(rv), defMod: defenceMod(n), rng: r });
    for (const t of TYPES) { const lostReal = Math.max(0, res.defLost[t] - guard[t]); n.fleet[t] = Math.max(0, n.fleet[t] - lostReal); rv.fleet[t] += res.att[t]; }
    const lines = [`They sent ${fleetLine(inc.ships)}. You defended with ${fleetLine(def)} (home guard included).`, `You lost ${fleetLine(res.defLost)}; they lost ${fleetLine(res.attLost)}.`];
    let title;
    if (res.winner === 'def') { title = `You repelled ${rv.name}’s ${inc.kind}`; n.stats.stab = clamp(n.stats.stab + 2, 0, 100); }
    else {
      title = `${rv.name}’s ${inc.kind} succeeded`;
      if (inc.kind === 'raid') {
        const prot = vaultRatio(n), expose = 1 - prot;
        const lm = R(Math.min(Math.max(0, n.treasury) * 0.12, 400 * n.tier) * expose), took = [];
        n.treasury -= lm; rv.treasury += lm;
        for (const c of COMMODITIES) { const q = Math.floor(n.hold[c.id].q * 0.15 * expose); if (q) { n.hold[c.id].q -= q; took.push(`${q} ${c.short}`); } }
        lines.push(`They took ${lm} Lumen${took.length ? ' and ' + took.join(', ') : ''} (Vaults shielded ${Math.round(prot * 100)}%).`);
      } else if (inc.kind === 'blockade') { n.blockadeUntil = n.turn + 4; lines.push('Your gates are blockaded for 4 turns: income −30% and no market trading.'); }
      else {
        const live = n.projects.done.filter(id => !n.projects.disabled.includes(id));
        if (live.length) { const id = live[Math.floor(r() * live.length)]; n.projects.disabled.push(id); lines.push(`They wrecked your ${PBY[id].name}. Repair it in Projects.`); }
      }
      n.stats.stab = clamp(n.stats.stab - 3, 0, 100);
    }
    n.shieldUntil = n.turn + 3;
    report(n, title, lines, res.winner === 'def'); rep.events.push(`${title}. See the Fleet tab for the battle report.`);
  }
  n.incoming = n.incoming.filter(x => x.arrive > n.turn);
  // your fleets reaching rivals
  for (const ms of n.missions.filter(x => x.arrive <= n.turn)) {
    const rv = n.rivals.find(x => x.id === ms.rv);
    const res = battle(ms.ships, rv.fleet, { attMod: attackMod(n), defMod: 1.1 * rivalMorale(rv), rng: r });
    rv.fleet = res.def; for (const t of TYPES) n.fleet[t] += res.att[t];
    const lines = [`You sent ${fleetLine(ms.ships)} against ${fleetLine(Object.fromEntries(TYPES.map(t => [t, res.def[t] + res.defLost[t]])))}.`, `You lost ${fleetLine(res.attLost)}; they lost ${fleetLine(res.defLost)}.`];
    let title;
    if (res.winner === 'att') {
      title = `Your ${ms.kind} on ${rv.name} succeeded`;
      if (ms.kind === 'raid') {
        const lb = (1 + mods(n).loot + (n.doctrine === 'wayfare' ? 0.25 : 0));
        const lm = R(Math.min(rv.treasury * 0.12, 400 * n.tier) * lb), q = Math.floor(rv.stock * 0.2 * lb);
        rv.treasury -= lm; rv.stock -= q; n.treasury += lm; addStock(n, rv.prod, q);
        lines.push(`You took ${lm} Lumen and ${q} ${COMMODITIES.find(c => c.id === rv.prod).name}.`);
      } else if (ms.kind === 'blockade') {
        rv.calmUntil = n.turn + 6; rep.shocks.push({ id: rv.prod, pct: 8, name: COMMODITIES.find(c => c.id === rv.prod).name, text: `${rv.name} blockaded: supply cut` });
        lines.push(`${rv.name} can't raid for 6 turns, and its ${COMMODITIES.find(c => c.id === rv.prod).name} exports dry up (+8%).`);
      } else {
        for (const t of TYPES) rv.fleet[t] = Math.floor(rv.fleet[t] * 0.7);
        n.sieges.push({ prod: rv.prod, q: 2 * n.tier, until: n.turn + 6 });
        lines.push(`Their fleet is crippled, and you take ${2 * n.tier} of their ${COMMODITIES.find(c => c.id === rv.prod).name} each turn for 6 turns.`);
      }
    } else title = `Your ${ms.kind} on ${rv.name} was beaten back`;
    report(n, title, lines, res.winner === 'att'); rep.events.push(`${title}. See the Fleet tab.`);
  }
  n.missions = n.missions.filter(x => x.arrive > n.turn);
}

/* ---------- extractors ---------- */
export const siteCost = (type, lvl) => { const b = EXTRACTORS[type].cost, m = EXTRACTOR_GROWTH ** (lvl - 1); return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.ceil(v * m)])); };
export function canSite(n, type) { if (n.sites.length >= siteSlots(n.tier)) return `All ${siteSlots(n.tier)} sites are in use. Climb a Type for more.`; return payable(n, siteCost(type, 1)); }
export function buildSite(n, type) { const err = canSite(n, type); if (err) return err; pay(n, siteCost(type, 1)); n.sites.push({ type, lvl: 1 }); log(n, `New ${EXTRACTORS[type].name} opened`, 'build'); return ''; }
export function canUpgrade(n, i) { const x = n.sites[i]; if (x.lvl >= EXTRACTOR_MAX_LVL) return 'Already at the highest level.'; return payable(n, siteCost(x.type, x.lvl + 1)); }
export function upgradeSite(n, i) { const err = canUpgrade(n, i); if (err) return err; const x = n.sites[i]; pay(n, siteCost(x.type, x.lvl + 1)); x.lvl++; log(n, `${EXTRACTORS[x.type].name} upgraded to level ${x.lvl}`, 'build'); return ''; }

/* ---------- metallurgy & industrial manufacturing ---------- */
export const plantCost = (id, lvl) => {
  const b = PLANTS[id].buildCost, m = PLANT_GROWTH ** (lvl - 1);
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.ceil(v * m)]));
};
export function canBuildPlant(n, id) {
  const p = PLANTS[id], st = n.plants?.[id] || { lvl: 0 };
  if (!p) return 'Unknown facility.';
  if (p.tier > n.tier) return `Unlocks at ${TIERS[p.tier - 1].name}.`;
  if (st.lvl >= PLANT_MAX_LVL) return 'Already at max facility level.';
  return payable(n, plantCost(id, st.lvl + 1));
}
export function buildPlant(n, id) {
  const err = canBuildPlant(n, id); if (err) return err;
  n.plants ??= {}; n.plants[id] ??= { lvl: 0, auto: false, frac: 0 };
  const p = PLANTS[id], st = n.plants[id];
  pay(n, plantCost(id, st.lvl + 1));
  st.lvl++;
  log(n, st.lvl === 1 ? `${p.name} commissioned` : `${p.name} upgraded to level ${st.lvl}`, 'build');
  return '';
}
export function mfgFee(n, id) {
  const p = PLANTS[id], st = n.plants?.[id] || { lvl: 0 };
  const lvlDisc = Math.max(0, st.lvl - 1) * 0.1;
  const projDisc = -mods(n).mfgFee;
  const decMult = n.decState === 'permanent' ? 1.35 : n.decState === 'decadent' ? 1.25 : 1;
  return Math.max(5, R(p.lm * Math.max(0.4, 1 - lvlDisc - projDisc) * decMult));
}
export function mfgYieldRate(n, id) {
  if (n.decState === 'decadent' || n.decState === 'permanent') return 0;
  const st = n.plants?.[id] || { lvl: 0 };
  if (st.lvl < 1) return 0;
  return Math.max(0, (st.lvl - 1) * 0.1 + mods(n).mfgYield);
}
export function maxManufacture(n, id) {
  const p = PLANTS[id], st = n.plants?.[id];
  if (!p || !st || st.lvl < 1 || p.tier > n.tier) return 0;
  const feeLm = mfgFee(n, id);
  let maxB = Math.floor(Math.max(0, n.treasury) / feeLm);
  for (const [k, v] of Object.entries(p.in)) maxB = Math.min(maxB, Math.floor(n.hold[k].q / v));
  return Math.max(0, maxB);
}
export function canManufacture(n, id, batches = 1) {
  batches = Math.floor(batches);
  const p = PLANTS[id], st = n.plants?.[id];
  if (!p) return 'Unknown recipe.';
  if (p.tier > n.tier) return `Unlocks at ${TIERS[p.tier - 1].name}.`;
  if (!st || st.lvl < 1) return `Build the ${p.name} first.`;
  if (!(batches >= 1)) return 'Choose at least 1 batch.';
  const cost = { lm: mfgFee(n, id) * batches };
  for (const [k, v] of Object.entries(p.in)) cost[k] = v * batches;
  return payable(n, cost);
}
export function manufacture(n, id, batches = 1, silent = false, outInfo = null) {
  batches = Math.floor(batches);
  const err = canManufacture(n, id, batches); if (err) return err;
  const p = PLANTS[id], st = n.plants[id], feeTotal = mfgFee(n, id) * batches;
  let basis = feeTotal;
  const cost = { lm: feeTotal };
  for (const [k, v] of Object.entries(p.in)) {
    const q = v * batches;
    cost[k] = q;
    basis += q * (n.hold[k].cost || 0);
  }
  pay(n, cost);
  const baseOut = batches * p.out;
  st.frac = (st.frac || 0) + baseOut * mfgYieldRate(n, id);
  const bonus = Math.floor(st.frac + 1e-9);
  st.frac = Math.max(0, st.frac - bonus);
  const produced = baseOut + bonus;
  addStock(n, id, produced, basis / produced);
  if (outInfo) { outInfo.produced = produced; outInfo.bonus = bonus; outInfo.feeTotal = feeTotal; }
  if (!silent) log(n, `Manufactured ${produced} ${CBY[id].short}${bonus ? ` (+${bonus} bonus yield)` : ''} at ${p.name}`, 'build');
  return '';
}
export function toggleAutoPlant(n, id) {
  const p = PLANTS[id], st = n.plants?.[id];
  if (!p || !st || st.lvl < 1) return `Build the ${p.name} first.`;
  st.auto = !st.auto;
  return '';
}
export function toggleProtectRite(n) {
  n.protectRite = !n.protectRite;
  return n.protectRite;
}
export function safeAutoBatches(n, id) {
  const p = PLANTS[id], st = n.plants?.[id];
  if (!p || !st || st.lvl < 1) return 0;
  let batches = Math.min(st.lvl, maxManufacture(n, id));
  if (n.protectRite && !n.ascended) {
    const reserve = riteFor(n);
    for (const [k, q] of Object.entries(p.in)) {
      const keep = reserve[k] || 0;
      const safe = Math.floor(Math.max(0, n.hold[k].q - keep) / q);
      batches = Math.min(batches, safe);
    }
  }
  return Math.max(0, batches);
}

/* ---------- post-ascension crises & seed expedition ---------- */
export function resolveCrisis(n, optIdx) {
  if (!n.crisis) return 'No active crisis.';
  const cr = LONG_DAWN_CRISES.find(x => x.id === n.crisis.id);
  const o = cr?.o?.[optIdx];
  if (!o) return 'Invalid option.';
  if (o.minFleet && count(n.fleet) < o.minFleet) return `Needs at least ${o.minFleet} active ships.`;
  const err = payable(n, o.cost || {});
  if (err) return err;
  pay(n, o.cost || {});
  for (const k of SK) if (o.d?.[k]) n.stats[k] = clamp(r1(n.stats[k] + o.d[k]), 0, 100);
  if (o.d?.ap) n.ap += o.d.ap;
  n.civicTrust = clamp(r1((n.civicTrust ?? 65) + (o.trust || 0)), 0, 100);
  n.decadence = clamp(r1((n.decadence ?? 0) + (o.dec || 0)), 0, 100);
  if (o.calmAll) for (const rv of n.rivals) rv.hostility = clamp(rv.hostility + o.calmAll, 0, 100);
  if (o.truceTurns) for (const rv of n.rivals) if (rv.status === 'hostile') { rv.status = 'pact'; rv.pactUntil = n.turn + o.truceTurns; }
  n.crisis = null;
  n.crisesDone = (n.crisesDone || 0) + 1;
  log(n, `Long Dawn Crisis resolved (${cr.title}): ${o.label}.`, 'event');
  return '';
}

export function resolveSummit(n, optIdx, outInfo = null) {
  if (!n.summit) return 'No active Accord summit.';
  const sm = ACCORD_SUMMITS.find(x => x.id === n.summit.id);
  const o = sm?.o?.[optIdx];
  if (!o) return 'Invalid option.';
  const err = payable(n, o.cost || {});
  if (err) return err;
  pay(n, o.cost || {});
  for (const k of SK) if (o.d?.[k]) n.stats[k] = clamp(r1(n.stats[k] + o.d[k]), 0, 100);
  if (o.d?.ap) n.ap += o.d.ap;
  n.civicTrust = clamp(r1((n.civicTrust ?? 65) + (o.trust || 0)), 0, 100);
  n.decadence = clamp(r1((n.decadence ?? 0) + (o.dec || 0)), 0, 100);
  if (o.calmAll) for (const rv of n.rivals) rv.hostility = clamp(rv.hostility + o.calmAll, 0, 100);
  if (outInfo && o.shock) outInfo.shock = o.shock;
  const partner = n.summit.rv;
  n.summit = null;
  n.summitsDone = (n.summitsDone || 0) + 1;
  log(n, `Accord Summit (${sm.title} with ${partner}): ${o.label}.`, 'event');
  return '';
}

export function checkGuardrails(n, issue, optIdx) {
  const o = issue?.o?.[optIdx];
  if (!o) return [];
  const { d } = effectiveDeltas(n, issue, o);
  const pd = projected(n, d);
  const nextStab = clamp(n.stats.stab + pd.stab, 0, 100);
  const nextEnergy = clamp(n.stats.energy + pd.energy, 0, 100);
  const de = decadenceEffect(n, issue, o);
  const nextDec = clamp((n.decadence || 0) + de.dec, 0, 100);
  const hits = [];
  if (pd.stab < 0 && nextStab < 45) hits.push(`Low Stability (${Math.round(nextStab)})`);
  if (pd.energy < 0 && Math.floor(nextEnergy / 4) < siteLevels(n)) hits.push('Grid Underpowered');
  if (inDecadencePhase(n) && de.dec > 0 && nextDec > 25) hits.push(`Decadence Risk (${Math.round(nextDec)})`);
  return hits;
}

export function surplusForSale(n, cat = 'product') {
  const keep = n.ascended ? {} : riteFor(n);
  const out = [];
  for (const c of COMMODITIES) {
    if (cat !== 'all' && c.cat !== cat) continue;
    const reserve = keep[c.id] || 0;
    const qty = Math.max(0, (n.hold[c.id]?.q || 0) - reserve);
    if (qty > 0) out.push({ id: c.id, qty, reserve });
  }
  return out;
}

export const canSeedExpedition = n => !!(n?.ascended && (n.projects?.done?.includes('voidark') || n.ap >= 3500));

export function buildLegacyPayload(oldNation, boonId, nextChallenge = 'none') {
  const prev = oldNation?.legacy || { cycles: 0, boons: [], challenges: [], hall: [] };
  const boons = [...new Set([...(prev.boons || []), ...(boonId && LEGACY_BOONS.some(b => b.id === boonId) ? [boonId] : [])])];
  const chDone = oldNation.challenge?.status === 'completed' ? oldNation.challenge.id : null;
  const challenges = [...new Set([...(prev.challenges || []), ...(chDone ? [chDone] : [])])];
  const validNextCh = CYCLE_CHALLENGES.some(c => c.id === nextChallenge) ? nextChallenge : 'none';
  const entry = {
    name: oldNation.name,
    doctrine: oldNation.doctrine,
    turns: oldNation.turn,
    ap: Math.round(oldNation.ap),
    crises: oldNation.crisesDone || 0,
    boon: boonId || null,
    challenge: chDone,
    date: Date.now(),
  };
  return {
    cycles: (prev.cycles || 0) + 1,
    boons,
    challenges,
    nextChallenge: validNextCh,
    hall: [entry, ...(prev.hall || [])].slice(0, 12),
  };
}
