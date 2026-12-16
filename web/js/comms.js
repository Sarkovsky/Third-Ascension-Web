// Comms: in-game messages. No decisions, only news: market briefs (buy, sell or hold),
// rival activity, treasury reports, and hints about the dispatch that is coming next.
import { COMMODITIES, RAW_COMMODITIES, PRODUCTS, PLANTS, HINT_PHRASES, RIVAL_NEWS, DOCTRINES, TIERS } from './content.js';
import { count, fleetLine } from './combat.js';
import * as E from './engine.js';

const CN = Object.fromEntries(COMMODITIES.map(c => [c.id, c]));
const pick = (a, r) => a[Math.floor(r() * a.length)];
const pct = x => `${x > 0 ? '+' : ''}${Math.round(x)}%`;

export function send(n, from, subj, body, tag = 'news') {
  n.mailSeq = (n.mailSeq || 0) + 1;
  n.mail.unshift({ id: n.mailSeq, t: n.turn, from, subj, body, tag, read: false });
  n.mail = n.mail.slice(0, 50);
}
export const unread = n => n.mail.filter(m => !m.read).length;

// Buy below the long-run level, sell well above it, hold when it is near and rising.
export function advice(market, id) {
  const c = CN[id], h = market.h[id], p = market.p[id], ratio = p / c.base;
  const trend = (h[h.length - 1] - h[Math.max(0, h.length - 6)]) / h[Math.max(0, h.length - 6)] * 100;
  const call = ratio < 0.85 ? 'Buy' : ratio > 1.2 ? 'Sell' : trend > 4 ? 'Hold' : trend < -4 ? 'Wait' : 'Hold';
  const why = ratio < 0.85 ? `trading ${pct((ratio - 1) * 100)} below its long-run level` : ratio > 1.2 ? `trading ${pct((ratio - 1) * 100)} above its long-run level` : `near its long-run level, ${pct(trend)} over 5 ticks`;
  return { call, why, ratio, trend };
}

function marketBrief(n, market) {
  const fmtLine = c => { const a = advice(market, c.id); return `${a.call.toUpperCase()} ${c.name} at ${market.p[c.id].toFixed(0)}: ${a.why}. You hold ${n.hold[c.id].q}.`; };
  const rawLines = RAW_COMMODITIES.map(fmtLine);
  const prodLines = PRODUCTS.map(fmtLine);
  send(n, 'Lattice Exchange desk', `Market brief, turn ${n.turn}`,
    `RAW COMMODITIES:\n${rawLines.join('\n')}\n\nMANUFACTURED PRODUCTS:\n${prodLines.join('\n')}\nPrices drift back toward their long-run levels over time, so extremes rarely last.`, 'market');
}

// Look at the dispatch already drawn for next turn and leak a hint about it.
function hintNext(n, data, r) {
  const i = n.issue && data.byId.get(n.issue.id); if (!i) return;
  const phrase = HINT_PHRASES[i.c] || 'something is brewing';
  const comms = [...new Set(i.o.filter(o => o.c).map(o => o.c))];
  const needs = new Set();
  for (const o of i.o) { const c = E.optionCost(n, i, o); for (const x of COMMODITIES) if (c[x.id] < 0) needs.add(x.id); }
  const short = [...needs].filter(k => n.hold[k].q < 8 * n.tier);
  const parts = [`Our people say ${phrase}. Expect a matter for the Council soon.`];
  if (comms.length) parts.push(`Whatever you decide, ${comms.join(' and ')} could swing. Traders who move early will do well.`);
  if (short.length) parts.push(`Be warned: the likely responses would draw on ${short.map(k => CN[k].name).join(' and ')}, and our stores are thin.`);
  if (n.issue.follow) parts.push('This is the consequence of an earlier choice of yours.');
  send(n, 'Office of Intelligence', `Whispers from ${i.c === 'Civil Liberties' ? 'the press' : i.c.toLowerCase()} circles`, parts.join(' '), 'hint');
}

function rivalNews(n, market, r) {
  const rv = pick(n.rivals, r);
  if ((rv.hostility > 45 || count(rv.fleet) > 25) && n.turn - (rv.warnedAt ?? -99) >= 12) {
    rv.warnedAt = n.turn;
    send(n, 'Fleet Marshal', `${rv.name} is massing ships`, `${rv.name} now fields ${fleetLine(rv.fleet)} and grows more hostile (${Math.round(rv.hostility)}). A strike on our lanes is likely within a few turns. Check our defences and fuel.`, 'war');
  } else {
    const text = pick(RIVAL_NEWS, r).replace('{r}', rv.name).replace('{c}', CN[rv.prod].name);
    const a = advice(market, rv.prod);
    send(n, 'Lattice Wire', `News from ${rv.name}`, `${text} Their main export, ${CN[rv.prod].name}, is ${a.why}.`, 'news');
  }
}

function treasuryReport(n) {
  const out = E.output(n), d = DOCTRINES[n.doctrine];
  const prod = RAW_COMMODITIES.filter(c => out[c.id]).map(c => `${out[c.id]} ${c.short}`).join(', ') || 'nothing';
  const activePlants = Object.values(PLANTS).filter(p => (n.plants?.[p.id]?.lvl || 0) > 0).length;
  const eff = Math.round(E.efficiency(n) * 100);
  const ready = E.tierReady(n), rite = E.riteFor(n);
  const riteTxt = Object.entries(rite).map(([k, v]) => `${n.hold[k].q}/${v} ${CN[k].short}`).join(', ');
  const vassalLm = E.vassalTributeLm(n), fedAp = E.federatedAP(n);
  const accordTxt = (vassalLm || fedAp) ? ` Accord diplomacy adds ${vassalLm ? `+${vassalLm} Lm tribute` : ''}${vassalLm && fedAp ? ' and ' : ''}${fedAp ? `+${fedAp} AP/turn` : ''}.` : '';
  const ascTxt = n.ascended ? 'Third Ascension complete; Extragalactic Horizon Works and Seed Expeditions are open in Build and Nation.' : `For the next ascension rite we hold ${riteTxt}${ready.res ? ', which is enough' : ''}.`;
  send(n, 'Treasury', `Report for turn ${n.turn}`,
    `Income is ${E.incomePerTurn(n)} Lumen a turn after fleet upkeep. Extractors produce ${prod} a turn at ${eff}% efficiency${eff < 100 ? ' (not enough Energy to power them all)' : ''}, with ${activePlants}/${Object.keys(PLANTS).length} industrial plants active.${accordTxt} ` +
    `${ascTxt} Under ${d.name}, ${d.perk[1].toLowerCase()}`, 'report');
}

// Called once per turn after the market has moved and the next dispatch is drawn.
export function writeMail(n, data, market, rep, r = Math.random) {
  if (n.turn % 5 === 0) marketBrief(n, market);
  if (r() < 0.4) hintNext(n, data, r);
  if (r() < 0.25) rivalNews(n, market, r);
  if (n.turn % 10 === 0) treasuryReport(n);
  for (const ev of rep.events) {
    if (/Warning: /.test(ev)) send(n, 'Fleet Marshal', 'Hostile fleet inbound', ev.replace('Warning: ', '') + ' Commission ships or hold reserves of fuel.', 'war');
    else if (/Long Dawn Crisis:/.test(ev)) send(n, 'The Accord of Embers', 'Long Dawn Crisis', ev, 'war');
    else if (/Accord Summit:/.test(ev)) send(n, 'Accord Secretariat', 'Joint Accord Summit', ev, 'report');
    else if (/Cycle Focus/.test(ev)) send(n, 'Chronicle Desk', 'Cycle Focus update', ev, 'report');
    else if (/Crisis unattended/.test(ev)) send(n, 'Civic Observatory', 'Crisis unattended', ev, 'war');
    else if (/non-aggression pact/.test(ev)) send(n, 'Office of Intelligence', 'Diplomatic pact expired', ev, 'news');
    else if (/fallen into Decadence|Permanent Decadence|Decadence is rising/.test(ev)) send(n, 'Civic Observatory', /Permanent Decadence/.test(ev) ? 'Permanent Decadence locked in' : /fallen/.test(ev) ? 'Crisis: Civilization in Decadence' : 'Civic Trust is eroding', ev, 'war');
    else if (/Saving Grace realized|Approaching Type III: Civic Trust/.test(ev)) send(n, 'The Accord of Embers', /Saving Grace/.test(ev) ? 'Saving Grace realized' : 'Civic Trust & Decadence', ev, 'report');
    else if (/reached|Third Ascension/.test(ev)) send(n, 'The Accord of Embers', 'A new age', ev, 'report');
  }
}

export function welcome(n, market) {
  send(n, 'The Accord of Embers', `Welcome, leader of ${n.name}`,
    `Every decision you make costs or earns resources, so keep Lumen and commodities in stock. Build Extractors in the Build tab to farm Helium-3, Dark-Matter Ore, Alloys and Antimatter, then commission Metallurgy & Industrial Plants to refine them into high-value Cryo-Superconductors, Phase Cores, Antimatter Drives and Astral Meta-Alloys. We will send market briefs and intelligence here. Messages never need an answer.`, 'report');
  marketBrief(n, market);
}
export { TIERS };
