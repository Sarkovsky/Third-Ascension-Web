// Battle resolution for Gate Conflicts. Pure and deterministic for a given rng,
// so the same file can run in the browser (rivals) and in Cloud Functions (player versus player).
import { SHIPS } from './content.js';

export const TYPES = ['raider', 'lancer', 'dread'];
export const ROUNDS = 4, RETREAT = 0.4; // a side retreats below 40% of its starting strength

export const count = f => TYPES.reduce((a, t) => a + (f[t] || 0), 0);
export const strength = f => TYPES.reduce((a, t) => a + (f[t] || 0) * Math.sqrt(SHIPS[t].atk * SHIPS[t].hp), 0);
const mult = (t, et) => SHIPS[t].beats === et ? 1.5 : SHIPS[et].beats === t ? 0.75 : 1;

// Damage one side deals this round, spread over the enemy's ship types by headcount.
function volley(from, to, mod, r) {
  const total = count(to), dmg = { raider: 0, lancer: 0, dread: 0 };
  if (!total) return dmg;
  for (const t of TYPES) {
    const n = from[t] || 0; if (!n) continue;
    const out = n * SHIPS[t].atk * mod * (0.9 + 0.2 * r());
    for (const et of TYPES) if (to[et]) dmg[et] += out * (to[et] / total) * mult(t, et);
  }
  return dmg;
}
// Turn damage into lost ships; the fractional part becomes a chance of one more loss.
function losses(fleet, dmg, r) {
  const lost = {};
  for (const t of TYPES) {
    const x = dmg[t] / SHIPS[t].hp, whole = Math.floor(x);
    lost[t] = Math.min(fleet[t] || 0, whole + (r() < x - whole ? 1 : 0));
  }
  return lost;
}

/**
 * att, def: { raider, lancer, dread } counts
 * opts: { attMod, defMod, rng } where mods already include doctrine, projects, morale and home bonus.
 */
export function battle(att, def, { attMod = 1, defMod = 1, rng = Math.random } = {}) {
  const A = { ...att }, D = { ...def }, a0 = strength(A), d0 = strength(D), rounds = [];
  for (let i = 0; i < ROUNDS; i++) {
    if (!count(A) || !count(D)) break;
    const la = losses(A, volley(D, A, defMod, rng), rng), ld = losses(D, volley(A, D, attMod, rng), rng);
    for (const t of TYPES) { A[t] -= la[t]; D[t] -= ld[t]; }
    rounds.push({ attLost: la, defLost: ld });
    if (strength(A) < a0 * RETREAT || strength(D) < d0 * RETREAT) break;
  }
  const aLeft = strength(A) / (a0 || 1), dLeft = strength(D) / (d0 || 1);
  const winner = !count(D) && count(A) ? 'att' : !count(A) ? 'def' : aLeft > dLeft ? 'att' : 'def';
  const diff = (x, y) => Object.fromEntries(TYPES.map(t => [t, (x[t] || 0) - (y[t] || 0)]));
  return { winner, rounds: rounds.length, att: A, def: D, attLost: diff(att, A), defLost: diff(def, D) };
}

export const morale = stab => 0.75 + stab / 200;
export const fleetLine = f => TYPES.filter(t => f[t]).map(t => `${f[t]} ${SHIPS[t].name}${f[t] > 1 ? 's' : ''}`).join(', ') || 'no ships';
