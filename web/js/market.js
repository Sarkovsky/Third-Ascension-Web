// Commodity & industrial product market. Pure functions on a plain object so the same code runs
// on a local market (ticks every turn) and the shared Firestore market (ticks by time).
import { COMMODITIES, MARKET_EVENTS } from './content.js';

export const HIST = 120;          // points of history kept per commodity
export const LIQUIDITY = 400;     // default depth for raw commodities
export const EVENT_CHANCE = 0.14; // per tick

const CN = Object.fromEntries(COMMODITIES.map(c => [c.id, c]));
const gauss = (r = Math.random) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const round = x => Math.round(x * 100) / 100;
const seedHistory = (c, r = Math.random) => {
  let x = c.base; const h = [];
  for (let i = 0; i < 30; i++) { x *= Math.exp(0.08 * Math.log(c.base / x) + c.vol * 0.7 * gauss(r)); h.push(round(x)); }
  return h;
};

export function ensureMarket(m, now = Date.now(), r = Math.random) {
  m.p ??= {}; m.h ??= {}; m.flow ??= {}; m.ev ??= [];
  m.tick ??= 0; m.lastTick ??= now;
  for (const c of COMMODITIES) {
    if (!Array.isArray(m.h[c.id]) || !m.h[c.id].length) {
      const h = seedHistory(c, r);
      m.h[c.id] = h;
      if (!(m.p[c.id] > 0)) m.p[c.id] = h[h.length - 1];
    }
    if (!(m.p[c.id] > 0)) m.p[c.id] = c.base;
    if (typeof m.flow[c.id] !== 'number' || Number.isNaN(m.flow[c.id])) m.flow[c.id] = 0;
  }
  return m;
}

export function newMarket(now = Date.now()) {
  const m = { p: {}, h: {}, flow: {}, ev: [], tick: 0, lastTick: now };
  return ensureMarket(m, now);
}

function push(m, id) { const h = m.h[id]; h.push(round(m.p[id])); if (h.length > HIST) h.splice(0, h.length - HIST); }
function note(m, text) { m.ev.unshift({ t: m.tick, text }); m.ev = m.ev.slice(0, 12); }

// One market step: mean reversion toward base, random walk, decaying demand pressure, rare events.
export function tick(m, r = Math.random) {
  ensureMarket(m);
  m.tick++;
  for (const c of COMMODITIES) {
    const p = m.p[c.id], liq = c.liq || LIQUIDITY;
    const rev = 0.05 * Math.log(c.base / p);
    const demand = 0.25 * (m.flow[c.id] / liq);
    m.p[c.id] = Math.max(c.base * 0.1, p * Math.exp(rev + demand + c.vol * gauss(r)));
    m.flow[c.id] *= 0.6;
  }
  if (r() < EVENT_CHANCE) {
    const [id, pct, text] = MARKET_EVENTS[Math.floor(r() * MARKET_EVENTS.length)];
    m.p[id] *= 1 + pct / 100;
    note(m, `${text} (${pct > 0 ? '+' : ''}${pct}%)`);
  }
  for (const c of COMMODITIES) push(m, c.id);
}

// An issue consequence or other shock moves one price by a percentage.
export function shock(m, id, pct, text) {
  ensureMarket(m);
  if (!CN[id]) return;
  m.p[id] = Math.max(1, m.p[id] * (1 + pct / 100));
  m.h[id][m.h[id].length - 1] = round(m.p[id]);
  if (text) note(m, text);
}

// Quote a trade: qty > 0 buys, qty < 0 sells. Price slides as you trade (slippage).
export function quote(m, id, qty, fee) {
  ensureMarket(m);
  const liq = CN[id]?.liq || LIQUIDITY;
  const p0 = m.p[id];
  const p1 = Math.max(1, p0 * (qty >= 0 ? 1 + 0.5 * qty / liq : Math.exp(0.5 * qty / liq)));
  const avg = (p0 + p1) / 2;
  const gross = avg * Math.abs(qty);
  const cost = qty > 0 ? gross * (1 + fee) : -gross * (1 - fee); // + spends Lumen, - receives
  return { avg: round(avg), after: round(p1), cost: round(cost), fee: round(gross * fee) };
}

export function trade(m, id, qty, fee) {
  ensureMarket(m);
  const q = quote(m, id, qty, fee);
  m.p[id] = q.after; m.flow[id] += qty;
  m.h[id][m.h[id].length - 1] = round(m.p[id]);
  return q;
}

// Advance a time-based market by however many ticks have passed (capped).
export function catchUp(m, now, every, cap = 48) {
  ensureMarket(m, now);
  const n = Math.min(cap, Math.floor((now - m.lastTick) / every));
  for (let i = 0; i < n; i++) tick(m);
  if (n > 0) m.lastTick = n === cap ? now : m.lastTick + n * every;
  return n;
}
