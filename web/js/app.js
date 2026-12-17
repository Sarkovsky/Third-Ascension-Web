import { STATS, DOCTRINES, COMMODITIES, RAW_COMMODITIES, PRODUCTS, TIERS, ASCENSION_AT, dispatchMax, DISPATCH_MIN_MS, DISPATCH_MAX_MS, LORE, HOMEWORLDS, FOUNDING, TIPS, PROJECTS, HORIZON_WORKS, LONG_DAWN_CRISES, LEGACY_BOONS, ACCORD_SUMMITS, CYCLE_CHALLENGES, PROJECTS_PER_TIER, SHIPS, MISSIONS, PROTECT_TURNS, EXTRACTORS, EXTRACTOR_MAX_LVL, siteSlots, PLANTS, PLANT_MAX_LVL, FUEL_PER_SHIPS } from './content.js';
import * as M from './comms.js';
import { quote, trade } from './market.js';
import { TYPES, count, fleetLine } from './combat.js';
import * as E from './engine.js';
import * as C from './cloud.js';
import { audio } from './audio.js';
import * as ENT from './entities.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 0) => Number(x).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
const sign = x => (x > 0 ? '+' : '') + x;
const CN = Object.fromEntries(COMMODITIES.map(c => [c.id, c]));
const linkTxt = (txt, issue = null) => (S.nation ? ENT.linkify(txt, S.nation, issue, esc) : esc(txt));
const entBtn = (kind, name, label = name, extra = {}) => {
  const attrs = [
    `type="button"`,
    `class="ent-link ent-${esc(kind)}"`,
    `data-ent-kind="${esc(kind)}"`,
    `data-ent-name="${esc(name)}"`,
    extra.id ? `data-ent-id="${esc(extra.id)}"` : '',
    extra.role ? `data-ent-role="${esc(extra.role)}"` : '',
    extra.org ? `data-ent-org="${esc(extra.org)}"` : '',
    extra.place ? `data-ent-place="${esc(extra.place)}"` : '',
  ].filter(Boolean).join(' ');
  return `<button ${attrs}>${esc(label)}</button>`;
};

const S = { data: null, nation: null, market: null, view: 'title', codexFrom: 'title', tab: 'council', comm: 'he3', qty: 10, pickDoc: 'vigil', world: 'gasmoon', answers: [0, 0, 0],
  draftName: '', busy: false, confirmReset: false, confirmSeed: false, confirmGuard: null, auditHideTurn: -1, seedBoon: 'seed_reactor', nextChallenge: 'none', startChallenge: null, pendingLegacy: null, target: null, mission: 'raid', send: { raider: 0, lancer: 0, dread: 0 }, entity: null };
const fmtDur = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s` : `${m}m ${String(sec).padStart(2, '0')}s`;
};
// hint mode: advisors (default) | exact | off; beta bypass: false (30m–1h 30m cooldown) | true (unlimited); guardrails: true (default)
const pref = {
  get hints() { try { return localStorage.getItem('ta.hints2') || 'advisors'; } catch { return 'advisors'; } },
  set hints(v) { try { localStorage.setItem('ta.hints2', v); } catch { /* ignore */ } },
  get bypass() { try { return localStorage.getItem('ta.betaBypass') === '1'; } catch { return false; } },
  set bypass(v) { try { localStorage.setItem('ta.betaBypass', v ? '1' : '0'); } catch { /* ignore */ } },
  get guardrails() { try { return localStorage.getItem('ta.guardrails') !== '0'; } catch { return true; } },
  set guardrails(v) { try { localStorage.setItem('ta.guardrails', v ? '1' : '0'); } catch { /* ignore */ } },
};

let toastT;
function toast(m) { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2800); }
async function persist() { try { await C.saveNation(S.nation); } catch (e) { console.error(e); toast('Saved on this device only. Cloud save failed.'); } }

/* ---------- boot ---------- */
async function loadData() {
  const res = await fetch('data/issues.json');
  if (!res.ok) throw new Error('Could not load issues');
  const reader = res.body.getReader(); const parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; const b = $('boot'); if (b) b.textContent = `Loading the Lattice archive… ${(got / 1e6).toFixed(1)} MB`; }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return E.indexIssues(JSON.parse(new TextDecoder().decode(buf)));
}
const adopt = n => {
  if (!n) return null;
  const m = E.migrate(n, S.data);
  const loc = C.loadLegacy();
  if ((m.legacy?.cycles || 0) > loc.cycles) C.saveLegacy(m.legacy);
  return m;
};

async function boot() {
  try { S.data = await loadData(); } catch { $('boot').textContent = 'The archive failed to load. Check your connection and reload.'; return; }
  S.mode = await C.init(async u => {
    if (u) {
      const n = await C.loadNation().catch(() => null), local = C.localNation();
      if (n) S.nation = adopt(n); else if (local) { S.nation = adopt(local); await persist(); toast('Your guest civilization now saves to your account.'); }
      C.watchMarket(m => { S.market = m; if (S.view === 'game' && S.tab === 'market') render(); });
    }
    S.market = await C.getMarket(); render();
  });
  S.nation = S.nation || adopt(await C.loadNation());
  S.market = await C.getMarket();
  render();
}

function renderEntityBubble() {
  const modal = $('entity-modal');
  if (!modal) return;
  if (!S.entity || !S.nation || S.view !== 'game') {
    modal.hidden = true;
    modal.innerHTML = '';
    return;
  }
  const card = ENT.buildEntityCard(S.entity, S.nation, S.data, S.market);
  const kindLabel = { office: 'Council Office', nation: 'Your Civilization', homeworld: 'Homeworld', rival: 'Sector Rival', faction: 'Faction & Polity', place: 'Sector Locale', person: 'Persona' }[card.kind] || 'Dossier';
  const linksHtml = card.links?.length
    ? `<div class="ent-sec"><h3>Connected</h3><div class="row ent-links">${card.links.map(l => entBtn(l.kind, l.name, l.name, l)).join('')}</div></div>`
    : '';
  modal.hidden = false;
  modal.innerHTML = `<div class="ent-backdrop" id="entity-backdrop">
    <section class="ent-bubble" role="dialog" aria-modal="true" aria-label="${esc(card.name)} dossier">
      <div class="ent-head">
        <div class="ent-pic"><img src="${esc(card.portrait)}" alt="${esc(card.name)}" referrerpolicy="no-referrer" onerror="this.style.display='none'"></div>
        <div class="ent-head-info">
          <div class="row" style="gap:8px;justify-content:space-between;align-items:center">
            <span class="kicker">${esc(kindLabel)}</span>
            ${card.badge ? `<span class="tag ${esc(card.badgeCls)}">${esc(card.badge)}</span>` : ''}
          </div>
          <h2>${esc(card.name)}</h2>
          <p class="ent-sub">${esc(card.subtitle)}</p>
        </div>
        <button type="button" class="ghost ent-close" data-a="close-entity" aria-label="Close dossier">✕</button>
      </div>
      <p class="ent-sum">${esc(card.summary)}</p>
      <div class="ent-sec">
        <h3>Your Interconnection</h3>
        <ul>${card.interconnection.map(line => `<li>${esc(line)}</li>`).join('')}</ul>
      </div>
      <div class="ent-sec">
        <h3>${S.nation.issue && !S.nation.showLast && S.tab === 'council' ? 'Relevance to This Dispatch' : 'Strategic Relevance'}</h3>
        <div class="ent-rel"><p>${esc(card.relevance)}</p></div>
      </div>
      ${linksHtml}
    </section>
  </div>`;
}

/* ---------- shell ---------- */
function render() {
  const v = S.view;
  $('hud').innerHTML = v === 'game' ? hud() : '';
  $('tabs').hidden = v !== 'game';
  if (v === 'game') $('tabs').innerHTML = tabs();
  $('view').innerHTML = { title: vTitle, lore: () => vLore('intro'), codex: () => vLore('codex'), doctrine: vDoctrine, founding: vFounding, game: vGame }[v]();
  if (v === 'game' && S.tab === 'market') drawChart();
  renderEntityBubble();
}

function account() {
  if (!C.cloudAvailable()) return '<p class="small mute">Guest mode: your civilization saves on this device. Add Firebase to the project to enable Google sign-in and the shared market.</p>';
  const u = C.currentUser();
  return u ? `<p class="small mute">Signed in as ${esc(u.displayName || u.email)}. Your civilization and the shared Lattice market sync to the cloud.</p><button class="ghost" data-a="signout">Sign out</button>`
    : `<p class="small mute">Sign in to save to the cloud and trade on the shared Lattice market.</p><button data-a="signin">Sign in with Google</button>`;
}

function vTitle() {
  const n = S.nation, leg = C.loadLegacy();
  const legBlock = (leg.cycles > 0 || leg.boons.length > 0)
    ? `<div class="card" style="margin-top:16px"><p class="kicker">Seed Legacy · Cycle ${leg.cycles + 1}</p><p class="small" style="margin:4px 0">Active Boons: <b>${leg.boons.map(id => LEGACY_BOONS.find(b => b.id === id)?.name || id).join(', ') || 'None'}</b></p>${leg.hall.length ? `<p class="small mute" style="margin:0">${leg.hall.length} civilization${leg.hall.length > 1 ? 's' : ''} recorded in the Hall of Ages (latest: ${esc(leg.hall[0].name)}, ${fmt(leg.hall[0].ap)} AP).</p>` : ''}</div>`
    : '';
  return `<section class="title"><div class="row" style="gap:8px"><p class="kicker">The Long Dark Before the Dawn</p><span class="tag beta">BETA</span></div><h1>Third Ascension</h1>
  <p>Lead a starving civilization up the ladder of energy, from one planet to a galaxy. Every decision moves your people, every decision moves the market, and your rivals are watching.</p>
  <div class="row">${n ? `<button class="pri" data-a="continue">Continue ${esc(n.name)}</button>` : ''}
  <button class="${n ? '' : 'pri'}" data-a="new">New civilization</button><button class="ghost" data-a="codex">Codex</button><a class="btn-ghost" href="guide.html">Field Manual</a></div>
  ${legBlock}
  <div style="margin-top:22px">${account()}</div></section>`;
}

function vLore(mode) {
  const nav = mode === 'intro'
    ? '<div class="row" style="margin-top:16px"><button class="pri" data-a="todoctrine">Choose your doctrine</button><button class="ghost" data-a="title">Back to main menu</button></div>'
    : `<div class="row">${S.codexFrom === 'game' && S.nation ? '<button class="pri" data-a="continue">Back to game</button><button class="ghost" data-a="title">Main menu</button>' : '<button class="pri" data-a="title">Back to main menu</button>'}<a class="btn-ghost" href="guide.html">Field Manual</a></div>`;
  return `<section class="lore card">${mode === 'intro' ? '<p class="kicker">Introduction</p>' : `<div class="row" style="justify-content:space-between;margin-bottom:10px"><p class="kicker">Codex</p>${nav}</div>`}<h2>The Long Dark Before the Dawn</h2>
  ${LORE.map(([h, ps]) => `<h3>${esc(h)}</h3>${ps.map(p => `<p>${esc(p)}</p>`).join('')}`).join('')}
  ${mode === 'intro' ? nav : ''}</section>${mode !== 'intro' ? `${vHow()}<div class="row" style="margin-top:12px">${nav}</div>` : ''}`;
}

function statBars(s) {
  return STATS.map(x => `<div class="sbar"><span>${x.name}</span><div class="bar"><i style="width:${s[x.k]}%"></i></div><span>${Math.round(s[x.k])}</span></div>`).join('')
    + `<div class="sbar"><span>Ascension Pts</span><div class="bar"><i style="width:${Math.min(100, s.ap / 30)}%;background:var(--ember)"></i></div><span>${Math.round(s.ap)}</span></div>`;
}

/* ---------- founding ---------- */
function vDoctrine() {
  const k = S.pickDoc, d = DOCTRINES[k], leg = S.pendingLegacy || C.loadLegacy();
  const pickCh = S.startChallenge ?? leg.nextChallenge ?? 'none';
  const legNote = leg.boons.length
    ? `<div class="ev" style="margin-bottom:10px"><b>Cycle ${leg.cycles + 1} Legacy Boons active:</b> ${leg.boons.map(id => LEGACY_BOONS.find(b => b.id === id)?.name || id).join(' · ')}</div>`
    : '';
  const chBlock = `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">
    <p class="small" style="margin:0 0 6px"><b>Cycle Focus</b> <span class="mute">(optional challenge for this cycle)</span></p>
    <div class="boon-grid">${CYCLE_CHALLENGES.map(c => {
      const done = (leg.challenges || []).includes(c.id);
      return `<button type="button" class="boon-btn" data-startch="${c.id}" aria-pressed="${pickCh === c.id}"><b>${esc(c.name)}${done ? ' <span class="tag" style="color:var(--good)">Earned</span>' : ''}</b><span class="small mute">${esc(c.desc)}</span></button>`;
    }).join('')}</div></div>`;
  const q = id => { const x = DOCTRINES[id]; return `<button data-doc="${id}" aria-pressed="${k === id}" style="color:${x.color}"><span class="small mute">${x.axis.join(' · ')}</span><b>${x.name}</b><span class="small" style="color:var(--ink)">${x.title}</span></button>`; };
  return `<div class="grid2"><section class="card"><p class="kicker">Step 1 of 2 · After the Accord of Embers</p><h2>Choose your doctrine</h2>
  ${legNote}
  <p class="mute small">Who steers the climb, one center or many hands? And do you conserve what is left, or burn it to grow?</p>
  <div class="axislab"><span>Stewardship</span><span>Expansion</span></div>
  <div class="quad">${q('vigil')}${q('forge')}${q('commons')}${q('wayfare')}</div>
  <div class="axislab"><span>Hub above · Web below</span><span></span></div></section>
  <section class="card" style="border-color:${d.color}55"><h2 style="color:${d.color}">${d.name}</h2><p class="kicker" style="color:var(--mute)">${d.title}</p><p>${esc(d.story)}</p>
  ${statBars(d.start)}
  <p style="margin-top:12px"><b class="up">${esc(d.perk[0])}:</b> ${esc(d.perk[1])}<br><b class="dn">${esc(d.weak[0])}:</b> ${esc(d.weak[1])}</p>
  <p class="small">Starting stores: <b>${fmt(d.res.lm)} Lumen</b>, ${RAW_COMMODITIES.map(c => `${d.res[c.id]} ${c.short}`).join(', ')}.</p>
  ${chBlock}
  <form id="f1" style="margin-top:12px"><label for="nname" class="small mute">Name your civilization</label>
  <input id="nname" maxlength="40" required value="${esc(S.draftName)}" placeholder="e.g. The Meridian Remnant">
  <div class="row" style="margin-top:12px"><button class="pri" type="submit">Next: your homeworld</button><button type="button" class="ghost" data-a="title">Back</button></div></form></section></div>`;
}

function vFounding() {
  const w = HOMEWORLDS[S.world];
  return `<div class="grid2"><section class="card"><p class="kicker">Step 2 of 2 · ${esc(S.draftName)}</p><h2>Your homeworld</h2>
  <p class="small mute">Your homeworld produces one commodity every turn. Sell it, build with it, or defend it from raiders.</p>
  <div class="quad">${Object.entries(HOMEWORLDS).map(([k, x]) => `<button data-world="${k}" aria-pressed="${S.world === k}" style="color:${CN[x.prod].color}"><span class="small mute">Produces ${CN[x.prod].name}</span><b>${x.name}</b><span class="small" style="color:var(--ink)">${x.note}</span></button>`).join('')}</div>
  <p style="margin-top:12px">${esc(w.story)}</p></section>
  <section class="card"><h2>The founding questions</h2>
  ${FOUNDING.map((f, i) => `<fieldset style="border:0;padding:0;margin:0 0 14px"><legend style="font-weight:600;margin-bottom:6px">${esc(f.q)}</legend>
    ${f.o.map((o, j) => `<label class="row" style="gap:10px;margin:6px 0;align-items:flex-start;flex-wrap:nowrap"><input type="radio" name="fq${i}" value="${j}" ${S.answers[i] === j ? 'checked' : ''} style="width:22px;min-height:22px;margin-top:2px;flex:none"><span>${esc(o[0])}<span class="chips" style="margin-top:4px">${Object.entries(o[1]).map(([k, v]) => `<span class="chip ${v > 0 ? 'up' : 'dn'}">${sign(v)} ${LBL[k]}</span>`).join('')}</span></span></label>`).join('')}</fieldset>`).join('')}
  <div class="row"><button class="pri" data-a="found">Found ${esc(S.draftName)}</button><button class="ghost" data-a="todoctrine">Back</button></div></section></div>`;
}

/* ---------- HUD + tabs ---------- */
const DEC_META = {
  vigorous: { label: 'Vigorous', cls: 'up', desc: 'Civic institutions hold public confidence with no Decadence drag.' },
  strained: { label: 'Drifting', cls: 'c', desc: 'Institutional strain is climbing. Rebuild Civic Trust to steady your civilization.' },
  decadent: { label: 'Decadent', cls: 'dn', desc: 'Lumen income −20%, passive AP −35%, combat −15%, foundry fees +25%, bonus yield disabled. Structural reforms can still restore public trust.' },
  recovered: { label: 'Renewed', cls: 'up', desc: 'Structural reform pulled your civilization back from Decadence. Keep Civic Trust healthy.' },
  permanent: { label: 'Permanent Decadence', cls: 'dn', desc: 'Institutional rot and cynicism have hardened permanently. Third Ascension is sealed.' },
};
function decChips(de, exact = true) {
  if (!de || (!de.trust && !de.dec)) return '';
  const out = [];
  if (de.trust) out.push(`<span class="chip ${de.trust > 0 ? 'up' : 'dn'}">${exact ? sign(de.trust) : (de.trust > 0 ? '▲' : '▼')} Civic Trust</span>`);
  if (de.dec) out.push(`<span class="chip ${de.dec < 0 ? 'up' : 'dn'}">${exact ? sign(de.dec) : (de.dec > 0 ? '▲' : '▼')} Decadence</span>`);
  return out.join('');
}

function hud() {
  const n = S.nation, d = DOCTRINES[n.doctrine], ready = E.tierReady(n);
  E.syncDispatches(n);
  const prev = n.tier > 1 ? E.tierAt(n, n.tier) : 0, pct = Math.max(0, Math.min(100, (n.ap - prev) / (ready.need - prev) * 100));
  const nextName = n.tier < 3 ? TIERS[n.tier].name : 'Third Ascension';
  const alerts = [];
  if (n.incoming.length) alerts.push(`${n.incoming.length} hostile fleet${n.incoming.length > 1 ? 's' : ''} inbound`);
  if (E.blockaded(n)) alerts.push(`Blockaded for ${n.blockadeUntil - n.turn} turns`);
  const decMeta = DEC_META[n.decState] || DEC_META.vigorous;
  const decBar = E.inDecadencePhase(n)
    ? `<div class="dec-bar"><span>Civic Trust <b class="${n.civicTrust >= 60 ? 'up' : n.civicTrust < 40 ? 'dn' : ''}">${Math.round(n.civicTrust)}</b></span><span>Decadence <b class="${n.decadence >= 65 ? 'dn' : n.decadence >= 35 ? 'c' : 'up'}">${Math.round(n.decadence)}</b></span><span class="tag dec-${n.decState}">${esc(decMeta.label)}</span>${n.decState === 'decadent' ? '<span class="small dn">−20% Lm · −35% AP · −15% Combat · +25% Mfg fee</span>' : n.decState === 'permanent' ? '<span class="small dn">Third Ascension sealed</span>' : ''}</div>`
    : '';
  const cap = dispatchMax(n.tier);
  const dBadge = pref.bypass ? '∞ (Beta bypass)' : `${n.dispatches}/${cap} dispatches`;
  return `<div class="hud"><div class="top"><div><span class="nm">${entBtn('nation', n.name, n.name)}</span> <span class="pill" style="color:${d.color}">${d.name}</span> <span class="tag beta">BETA</span></div>
  <div class="row" style="gap:10px"><span class="small mute">${TIERS[n.tier - 1].name} · ${TIERS[n.tier - 1].sub} · turn ${n.turn} · ${dBadge}</span><button class="ghost audio-btn" data-a="audio" aria-pressed="${audio.isEnabled()}" title="Toggle ambient space audio &amp; cues">${audio.isEnabled() ? 'Audio: ON' : 'Audio: OFF'}</button></div></div>
  ${resStrip(n)}${decBar}
  ${alerts.length ? `<div class="alert">${alerts.map(esc).join(' · ')}</div>` : ''}
  <div class="meters">${STATS.map(x => `<div class="m"><b>${x.name}</b><span>${Math.round(n.stats[x.k])}</span><div class="bar"><i style="width:${n.stats[x.k]}%"></i></div></div>`).join('')}</div>
  <div class="apbar"><div class="row small" style="justify-content:space-between"><span>Ascension Points <b class="num">${fmt(n.ap)}</b></span><span class="mute">${n.ascended ? 'Third Ascension complete' : ready.blocked ? 'Ascension blocked (Permanent Decadence)' : `${nextName}: ${fmt(ready.need)} AP${ready.ap ? ' ✓' : ''} · ${PROJECTS_PER_TIER} projects${ready.proj ? ' ✓' : ''} · rite${ready.res ? ' ✓' : ''}`}</span></div><div class="bar"><i style="width:${n.ascended ? 100 : pct}%"></i></div></div></div>`;
}
const ICONS = {
  council: '<path d="M4 20h16M6 20V9m12 11V9M3 9l9-5 9 5M10 20v-6h4v6"/>',
  market: '<path d="M3 20h18M5 16l4-5 4 3 6-8"/>',
  comms: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  build: '<path d="M4 20h16M7 20V10l5-5 5 5v10M10 20v-5h4v5"/>',
  fleet: '<path d="M12 3l3 8-3 2-3-2zM6 14l6 7 6-7-6-1z"/>',
  nation: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>',
};
const TAB_ORDER = ['council', 'comms', 'market', 'build', 'fleet', 'nation'];
function tabs() {
  const n = S.nation, u = M.unread(n);
  return TAB_ORDER.map(k => `<button data-tab="${k}" aria-current="${S.tab === k}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg><span>${k[0].toUpperCase() + k.slice(1)}</span>${k === 'comms' && u ? `<i class="dot">${u}</i>` : ''}${k === 'fleet' && n.incoming.length ? '<i class="dot">!</i>' : ''}</button>`).join('');
}
function vGame() { if (S.tab === 'projects') S.tab = 'build'; return { council: vCouncil, comms: vComms, market: vMarket, build: vBuild, fleet: vFleet, nation: vNation }[S.tab](); }

/* ---------- council ---------- */
const costChips = c => [c.lm ? `<span class="chip ${c.lm > 0 ? 'up' : 'dn'} res">${sign(fmt(c.lm))} Lm</span>` : '', ...COMMODITIES.filter(x => c[x.id]).map(x => `<span class="chip ${c[x.id] > 0 ? 'up' : 'dn'} res">${sign(c[x.id])} ${x.short}</span>`)].join('');
function resStrip(n) {
  const out = E.output(n);
  const chip = c => `<span class="rs" title="${c.name}"><i style="background:${c.color}"></i><b>${fmt(n.hold[c.id].q)}</b> ${c.short}${out[c.id] ? ` <em>+${out[c.id]}</em>` : ''}</span>`;
  return `<div class="res-strip"><span class="rs"><i style="background:#ffd27a"></i><b>${fmt(n.treasury)}</b> Lm <em>${sign(E.incomePerTurn(n))}</em></span>${RAW_COMMODITIES.map(chip).join('')}<span class="rs-sep" aria-hidden="true"></span>${PRODUCTS.map(chip).join('')}</div>`;
}
function sidePanel() {
  const n = S.nation, mail = n.mail.slice(0, 3);
  return `<section class="card side"><h3>Comms${M.unread(n) ? ` <span class="badge">${M.unread(n)}</span>` : ''}</h3>${mail.map(m => `<button class="mail ${m.read ? '' : 'new'}" data-mail="${m.id}"><span class="small mute">${esc(m.from)} · turn ${m.t}</span><b>${esc(m.subj)}</b></button>`).join('') || '<p class="small mute">No messages yet.</p>'}
  <button class="ghost" data-tab="comms">Open inbox</button></section>
  <section class="card side"><h3>Stores &amp; Products</h3>
  <div class="mkt-sec" style="margin-top:6px">Raw Materials</div>
  ${RAW_COMMODITIES.map(c => { const a = M.advice(S.market, c.id); return `<div class="row" style="justify-content:space-between"><span style="color:${c.color}">${c.short}</span><span>${fmt(n.hold[c.id].q)} held</span><span class="tag">${a.call}</span></div>`; }).join('')}
  <div class="mkt-sec">Manufactured</div>
  ${PRODUCTS.map(c => { const a = M.advice(S.market, c.id); return `<div class="row" style="justify-content:space-between"><span style="color:${c.color}">${c.short}</span><span>${fmt(n.hold[c.id].q)} held</span><span class="tag">${a.call}</span></div>`; }).join('')}
  <p class="small mute" style="margin-top:8px">Calls come from the Exchange desk: buy below the long-run price, sell well above it.</p></section>`;
}
function vComms() {
  const n = S.nation, open = S.openMail;
  return `<section class="card"><h2>Comms</h2><p class="small mute">News, market briefs and intelligence. Tap any nation, faction, place or contact inside a brief to inspect them.</p>
  <div class="row" style="margin-bottom:8px"><button class="ghost" data-a="readall">Mark all read</button></div>
  ${n.mail.map(m => `<article class="mailrow ${m.read ? '' : 'new'} ${m.tag}"><button class="mail" data-mail="${m.id}"><span class="small mute">${esc(m.from)} · turn ${m.t}</span><b>${esc(m.subj)}</b></button>${open === m.id ? `<div class="mailbody"><div class="small mute" style="margin-bottom:6px">From ${linkTxt(m.from)} · turn ${m.t}</div>${linkTxt(m.body).replace(/\n/g, '<br>')}</div>` : ''}</article>`).join('') || '<p class="mute">Your inbox is empty.</p>'}</section>`;
}
const LBL = { econ: 'Economy', civil: 'Civil Freedom', polit: 'Political Freedom', energy: 'Energy', lumen: 'Lumen Income', stab: 'Stability', ap: 'Ascension' };
const chips = d => Object.entries(d).filter(([, v]) => v).map(([k, v]) => `<span class="chip ${v > 0 ? 'up' : 'dn'}">${sign(Math.round(v * 10) / 10)} ${LBL[k]}</span>`).join('');
function arrows(d) { return Object.entries(d).filter(([k, v]) => v && k !== 'ap').sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2).map(([k, v]) => `<span class="chip ${v > 0 ? 'up' : 'dn'}">${v > 0 ? '▲' : '▼'} ${LBL[k]}</span>`).join(''); }

function vCrisisBanner(n) {
  if (!n.ascended || !n.crisis) return '';
  const cr = LONG_DAWN_CRISES.find(x => x.id === n.crisis.id);
  if (!cr) return '';
  const left = Math.max(0, n.crisis.deadline - n.turn);
  return `<section class="card crisis">
    <div class="row" style="justify-content:space-between;margin-bottom:6px">
      <p class="kicker" style="color:#e7a6ff">Long Dawn Crisis · Post-Ascension</p>
      <span class="tag f">${left} turn${left === 1 ? '' : 's'} left</span>
    </div>
    <h3>${linkTxt(cr.title)}</h3>
    <p>${linkTxt(cr.prompt)}</p>
    ${cr.o.map((o, idx) => {
      const miss = [];
      if ((o.cost?.lm || 0) > n.treasury) miss.push(`${fmt(o.cost.lm - n.treasury)} Lm`);
      for (const c of COMMODITIES) if ((o.cost?.[c.id] || 0) > n.hold[c.id].q) miss.push(`${o.cost[c.id] - n.hold[c.id].q} ${c.short}`);
      if (o.minFleet && count(n.fleet) < o.minFleet) miss.push(`${o.minFleet}+ ships`);
      const costTxt = o.cost && Object.keys(o.cost).length ? costLine(o.cost) : 'No upfront cost';
      return `<button class="opt ${miss.length ? 'locked' : ''}" data-crisis="${idx}" ${miss.length ? 'disabled' : ''}><b>${idx + 1}</b>${esc(o.label)}<span class="chips"><span class="chip c">${esc(costTxt)}</span><span class="chip adv">${esc(o.note)}</span></span>${miss.length ? `<span class="need">Needs ${esc(miss.join(', '))}</span>` : ''}</button>`;
    }).join('')}
  </section>`;
}

function vSummitBanner(n) {
  if (!n.summit) return '';
  const sm = ACCORD_SUMMITS.find(x => x.id === n.summit.id);
  if (!sm) return '';
  const rvObj = n.rivals.find(r => r.name.toLowerCase() === String(n.summit.rv || '').toLowerCase());
  const rvLink = entBtn(rvObj ? 'rival' : 'faction', n.summit.rv, n.summit.rv, rvObj ? { id: rvObj.id } : {});
  return `<section class="card summit">
    <div class="row" style="justify-content:space-between;margin-bottom:6px">
      <p class="kicker" style="color:var(--good)">Accord Summit · ${rvLink}</p>
      <span class="tag dip-fed">No dispatch cost</span>
    </div>
    <h3>${linkTxt(sm.title)}</h3>
    <p>${rvLink} ${linkTxt(sm.prompt.charAt(0).toLowerCase() + sm.prompt.slice(1))}</p>
    ${sm.o.map((o, idx) => {
      const miss = [];
      if ((o.cost?.lm || 0) > n.treasury) miss.push(`${fmt(o.cost.lm - n.treasury)} Lm`);
      for (const c of COMMODITIES) if ((o.cost?.[c.id] || 0) > n.hold[c.id].q) miss.push(`${o.cost[c.id] - n.hold[c.id].q} ${c.short}`);
      const costTxt = o.cost && Object.keys(o.cost).length ? costLine(o.cost) : 'No upfront cost';
      return `<button class="opt ${miss.length ? 'locked' : ''}" data-summit="${idx}" ${miss.length ? 'disabled' : ''}><b>${idx + 1}</b>${esc(o.label)}<span class="chips"><span class="chip c">${esc(costTxt)}</span><span class="chip adv">${esc(o.note)}</span></span>${miss.length ? `<span class="need">Needs ${esc(miss.join(', '))}</span>` : ''}</button>`;
    }).join('')}
  </section>`;
}

function vAuditBanner(n) {
  if (S.auditHideTurn === n.turn) return '';
  const items = [];
  const calls = S.market ? COMMODITIES.map(c => ({ c, a: M.advice(S.market, c.id) })).filter(x => x.a.call === 'Buy' || x.a.call === 'Sell') : [];
  if (calls.length) {
    const buys = calls.filter(x => x.a.call === 'Buy').map(x => x.c.short);
    const sells = calls.filter(x => x.a.call === 'Sell' && (n.hold[x.c.id]?.q || 0) > 0).map(x => x.c.short);
    if (buys.length) items.push(`<span><b class="up">Exchange Buy:</b> ${esc(buys.join(', '))}</span>`);
    if (sells.length) items.push(`<span><b class="c" style="color:#ffd27a">Sell Peak Held:</b> ${esc(sells.join(', '))}</span>`);
  }
  const eff = Math.round(E.efficiency(n) * 100);
  if (eff < 100) items.push(`<span><b class="dn">Grid:</b> ${eff}% (${E.gridPower(n)}/${E.siteLevels(n)} power)</span>`);
  const b = n.projects?.building;
  if (b && b.left <= 2) items.push(`<span><b>Finishing:</b> ${esc(E.projectById(b.id).name)} (${b.left}t)</span>`);
  const paused = Object.values(PLANTS).filter(p => n.plants?.[p.id]?.lvl > 0 && n.plants?.[p.id]?.auto && E.safeAutoBatches(n, p.id) === 0 && E.maxManufacture(n, p.id) > 0);
  if (paused.length) items.push(`<span><b>Rite Lock Paused:</b> ${esc(paused.map(p => p.name).join(', '))}</span>`);
  const ready = E.tierReady(n);
  if (!n.ascended && ready.ap && ready.proj && ready.res && !ready.blocked) {
    items.push(`<span><b class="up">Rite Ready:</b> Next decision advances tier!</span>`);
  }
  if (!items.length) return '';
  return `<section class="card audit-card">
    <div class="row" style="justify-content:space-between;margin-bottom:4px">
      <p class="kicker" style="color:var(--cold)">Status Digest · Turn ${n.turn}</p>
      <button class="ghost" data-a="dismisssummary" style="min-height:28px;padding:0 10px;font-size:12px">Hide</button>
    </div>
    <div class="row small" style="gap:8px 18px">${items.join('')}</div>
  </section>`;
}

function vRecess(n, warn) {
  const left = E.nextDispatchIn(n), cap = dispatchMax(n.tier);
  const fmtBound = ms => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`; };
  const cdLbl = `${fmtBound(DISPATCH_MIN_MS)}–${fmtBound(DISPATCH_MAX_MS)}`;
  const out = E.output(n), eff = Math.round(E.efficiency(n) * 100), slots = siteSlots(n.tier);
  const b = n.projects.building, bName = b ? E.projectById(b.id).name : '';
  const plantList = Object.values(PLANTS);
  const activePlants = plantList.filter(p => (n.plants?.[p.id]?.lvl || 0) > 0).length;
  const autoPlants = plantList.filter(p => n.plants?.[p.id]?.lvl > 0 && n.plants?.[p.id]?.auto).length;
  const mktRow = c => {
    const ch = change(c.id), a = M.advice(S.market, c.id);
    return `<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)">
      <span style="color:${c.color}"><b>${c.short}</b></span>
      <span class="num">${fmt(S.market.p[c.id], 2)} <small class="${ch >= 0 ? 'up' : 'dn'}">${sign(ch.toFixed(1))}%</small></span>
      <span class="tag">${a.call}</span>
    </div>`;
  };
  const prodTxt = RAW_COMMODITIES.filter(c => out[c.id]).map(c => `+${out[c.id]} ${c.short}`).join(', ') || 'none';
  const main = `${warn}${vCrisisBanner(n)}${vSummitBanner(n)}${vAuditBanner(n)}
  <section class="card">
    <div class="row" style="justify-content:space-between;margin-bottom:6px">
      <p class="kicker">Council in Recess</p>
      <span class="tag">0/${cap} dispatches ready · every ${cdLbl}</span>
    </div>
    <h2>Next dispatch arrives in <span class="num" id="cd-timer">${fmtDur(left)}</span></h2>
    <p class="mute">Dispatches arrive on an unpredictable cadence every 30 minutes to 1h 30m (up to ${cap} stored at ${TIERS[n.tier - 1].name}; 5 in Type I, 10 in Type II, 15 in Type III). Between dispatches, read the Lattice charts, refine raw materials into high-value industrial products, and plan projects or fleet missions.</p>
    <div class="row" style="margin-top:12px">
      <button class="pri" data-tab="market">Open Market &amp; Charts</button>
      <button data-tab="build">Metallurgy &amp; Projects</button>
      <button class="ghost" data-bypass="1">Beta: bypass cooldown</button>
    </div>
  </section>
  <div class="grid2">
    <section class="card">
      <h3>Market Pulse</h3>
      <p class="small mute">Prices tick every 5 minutes. Compare raw input prices against manufactured goods before the next shock.</p>
      <div class="mkt-sec" style="margin-top:6px">Raw Commodities</div>
      ${RAW_COMMODITIES.map(mktRow).join('')}
      <div class="mkt-sec">Manufactured Products</div>
      ${PRODUCTS.map(mktRow).join('')}
      <div class="row" style="margin-top:12px"><button data-tab="market">Trade &amp; Read Charts</button></div>
    </section>
    <section class="card">
      <h3>Assets, Metallurgy &amp; Projects</h3>
      <p class="small">Extractors: <b>${n.sites.length}/${slots}</b> sites at <b class="${eff < 100 ? 'dn' : 'up'}">${eff}%</b> efficiency (${prodTxt}/turn).</p>
      <p class="small">Industrial Plants: <b>${activePlants}/${plantList.length}</b> built (${autoPlants} on auto-run each turn).</p>
      <p class="small">${b ? `Under construction: <b>${esc(bName)}</b> (${b.left} turn${b.left > 1 ? 's' : ''} left).` : 'No project currently under construction.'}</p>
      <p class="small mute">Fleet: ${count(n.fleet)} ship${count(n.fleet) === 1 ? '' : 's'} at home · ${M.unread(n)} unread comms.</p>
      <div class="row" style="margin-top:12px"><button data-tab="build">Open Build &amp; Metallurgy</button><button class="ghost" data-tab="fleet">Fleet</button></div>
    </section>
  </div>`;
  return `<div class="lay"><div>${main}</div><aside>${sidePanel()}</aside></div>`;
}

function vCouncil() {
  const n = S.nation;
  E.syncDispatches(n);
  if (n.showLast && n.last) return vResult(n.last);
  const warn = n.incoming.map(x => { const rv = n.rivals.find(r => r.id === x.rv); return `<div class="alert row" style="justify-content:space-between"><span>${entBtn('rival', rv.name, rv.name, { id: rv.id })}'s ${x.kind} fleet (${count(x.ships)} ships) arrives in ${x.arrive - n.turn} turn${x.arrive - n.turn > 1 ? 's' : ''}.</span><button class="ghost" data-tab="fleet">Prepare</button></div>`; }).join('');
  if (!pref.bypass && n.dispatches <= 0) return vRecess(n, warn);
  if (!n.issue) { n.issue = E.drawIssue(n, S.data, S.market); persist(); }
  const i = S.data.byId.get(n.issue.id), mode = pref.hints, adv = mode === 'advisors' ? E.advise(n, i) : [];
  const emerg = E.emergency(n, i);
  const tip = n.turn < TIPS.length ? `<div class="card tip"><b>Tip ${n.turn + 1} of ${TIPS.length}.</b> ${esc(TIPS[n.turn])}</div>` : '';
  const rosterRaw = ENT.extractEntitiesFromText(`${i.ti} ${i.p} ${i.o.map(o => o.x).join(' ')}`, i);
  const roster = rosterRaw.map(it => {
    const rv = (it.kind === 'faction' || it.kind === 'rival') ? n.rivals.find(r => r.name.toLowerCase() === it.name.toLowerCase()) : null;
    return rv ? { ...it, kind: 'rival', id: rv.id, name: rv.name } : it;
  });
  const advisorBar = `<div class="adv-bar">
    <span class="adv-bar-lbl">Advisors</span>
    ${['Treasurer', 'Speaker', 'Marshal'].map(nm => entBtn('office', nm, nm)).join('')}
    ${roster.length ? `<span class="adv-bar-lbl" style="margin-left:6px">Named</span>${roster.map(it => entBtn(it.kind, it.name, it.name, it)).join('')}` : ''}
  </div>`;
  const main = `${warn}${vCrisisBanner(n)}${vSummitBanner(n)}${vAuditBanner(n)}${tip}<article class="card issue"><div class="meta"><span class="tag ${i.c === 'Decadence' ? 'dec-tag' : ''}">${esc(i.c)}</span><span>${TIERS[i.t - 1].name}</span>${n.issue.follow ? '<span class="tag f">Follow-up</span>' : ''}<span>Dispatch ${n.turn + 1}</span></div>
  <h2>${linkTxt(i.ti, i)}</h2><p>${linkTxt(i.p, i)}</p>
  ${advisorBar}
  ${i.o.map((o, j) => { const { d, bonusLumen } = E.effectiveDeltas(n, i, o), pd = E.projected(n, d), de = E.decadenceEffect(n, i, o);
    const who = adv.filter(a => a.pick === j).map(a => a.name);
    const extra = (o.c ? `<span class="chip c">${o.c} ${o.p > 0 ? '▲' : '▼'}</span>` : '') + (bonusLumen ? `<span class="chip up">+${bonusLumen} Lumen</span>` : '');
    const body = mode === 'exact' ? chips(pd) + decChips(de, true) + (o.c ? `<span class="chip c">${o.c} ${sign(o.p)}%</span>` : '') + (bonusLumen ? `<span class="chip up">+${bonusLumen} Lumen</span>` : '')
      : mode === 'advisors' ? arrows(pd) + decChips(de, false) + extra + (who.length ? `<span class="chip adv">${who.join(' & ')} back${who.length > 1 ? '' : 's'} this</span>` : '') : '';
    const cost = E.optionCost(n, i, o), miss = E.shortfall(n, cost), locked = miss.length && !emerg;
    const guards = !locked && pref.guardrails ? E.checkGuardrails(n, i, j) : [];
    const gk = `${n.turn}:${n.issue.id}:${j}`, armed = S.confirmGuard === gk;
    return `<button class="opt ${locked ? 'locked' : ''}${guards.length ? ' guarded' : ''}${armed ? ' armed' : ''}" data-opt="${j}" ${locked ? 'disabled' : ''}><b>${'ABCD'[j]}</b>${esc(o.x)}<span class="chips">${costChips(cost)}${body}${guards.map(g => `<span class="guardrail-chip">⚠ ${esc(g)}</span>`).join('')}</span>${miss.length ? `<span class="need">${locked ? 'Needs' : 'Short of'} ${esc(miss.join(', '))}</span>` : ''}${armed ? `<span class="need" style="color:#ffd27a">Guardrail: tap or press ${'ABCD'[j]} again to confirm</span>` : ''}</button>`; }).join('')}
  ${emerg ? '<div class="alert">You can\'t afford any response in full. Any choice becomes an emergency decree: it goes ahead with what you have, but costs Stability and Political Freedom.</div>' : ''}
  </article>`;
  return `<div class="lay"><div>${main}</div><aside>${sidePanel()}</aside></div>`;
}

function vResult(r) {
  const n = S.nation;
  const mfgTxt = r.mfg && Object.keys(r.mfg).length ? ` · refined ${Object.entries(r.mfg).map(([k, v]) => `+${v} ${CN[k].short}`).join(', ')}` : '';
  return `<div class="lay"><div><article class="card result ${r.events.some(e => /Third Ascension/.test(e)) ? 'ascend' : ''}"><p class="kicker">Outcome · turn ${n.turn}</p><h2>${linkTxt(r.title)}</h2>
  <p class="mute">You chose: ${linkTxt(r.choice)}</p><p>${linkTxt(r.outcome)}</p>
  <div class="chips">${r.cost ? costChips(r.cost) : ''}${chips(r.d)}${decChips(r.dec, true)}${r.shocks.map(s => `<span class="chip c">${esc(s.name)} ${sign(s.pct)}%</span>`).join('')}${r.bonusLumen ? `<span class="chip up">+${r.bonusLumen} Lumen bonus</span>` : ''}</div>
  <p class="small mute" style="margin-top:12px">This turn: ${sign(fmt(r.income))} Lumen after fleet upkeep · extractors ${typeof r.prod === 'object' ? RAW_COMMODITIES.filter(c => r.prod[c.id]).map(c => `+${r.prod[c.id]} ${c.short}`).join(', ') || 'idle' : `+${r.prod}`}${mfgTxt}${r.fuel ? ` · fleet fuel −${r.fuel} He-3` : ''} · +${r.passive} Ascension Points.</p>
  ${r.follow ? `<div class="ev">A follow-up is coming: <b>${linkTxt(r.follow)}</b></div>` : ''}
  ${r.events.map(e => `<div class="ev">${linkTxt(e)}</div>`).join('')}
  <div class="row" style="margin-top:14px"><button class="pri" data-a="next">${pref.bypass || n.dispatches > 0 ? 'Next dispatch' : 'Continue'}</button><button class="ghost" data-tab="market">Market</button><button class="ghost" data-tab="comms">Comms${M.unread(n) ? ` (${M.unread(n)})` : ''}</button></div></article></div><aside>${sidePanel()}</aside></div>`;
}

async function choose(j) {
  if (S.busy) return;
  const n = S.nation, i = n?.issue && S.data.byId.get(n.issue.id);
  if (pref.guardrails && i && i.o[j]) {
    const cost = E.optionCost(n, i, i.o[j]), miss = E.shortfall(n, cost), locked = miss.length && !E.emergency(n, i);
    if (!locked) {
      const guards = E.checkGuardrails(n, i, j);
      const gk = `${n.turn}:${n.issue.id}:${j}`;
      if (guards.length && S.confirmGuard !== gk) {
        S.confirmGuard = gk;
        audio.cue('alert');
        toast(`Guardrail: ${guards.join(', ')}. Confirm again to proceed.`);
        render();
        return;
      }
    }
  }
  S.confirmGuard = null;
  S.entity = null;
  S.busy = true;
  try {
    const rep = E.decide(n, S.data, j, Math.random, pref.bypass);
    for (const s of rep.shocks) S.market = await C.marketShock(s.id, s.pct, s.text);
    S.market = await C.marketTurn();
    n.issue = E.drawIssue(n, S.data, S.market); n.showLast = true;
    M.writeMail(n, S.data, S.market, rep);
    audio.cue(rep.events.some(e => /Third Ascension|reached:/.test(e)) ? 'ascend' : 'click');
    await persist();
  } catch (e) { console.error(e); toast(/afford|No dispatches/.test(e.message) ? e.message : 'Something went wrong saving that decision.'); }
  S.busy = false; render(); scrollTo(0, 0);
}

/* ---------- market + portfolio ---------- */
function change(id, back = 10) {
  const h = S.market?.h?.[id]; if (!h?.length) return 0;
  const a = h[Math.max(0, h.length - 1 - back)], b = h[h.length - 1];
  return a ? (b - a) / a * 100 : 0;
}
function spark(id, w = 90, h = 30) {
  const a = (S.market?.h?.[id] || []).slice(-40);
  if (!a.length) return '';
  const mn = Math.min(...a), mx = Math.max(...a), r = mx - mn || 1, denom = Math.max(1, a.length - 1);
  const pts = a.map((v, i) => `${(i / denom * w).toFixed(1)},${(h - 2 - (v - mn) / r * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${CN[id].color}" stroke-width="1.6"/></svg>`;
}
function portfolio() {
  const n = S.nation; let total = 0;
  const rows = COMMODITIES.map(c => { const h = n.hold[c.id], px = S.market.p[c.id], val = h.q * px, pl = h.q && h.cost ? (px - h.cost) * h.q : 0; total += val; return { c, h, px, val, pl }; });
  const worth = n.treasury + total;
  const surplus = E.surplusForSale(n, 'product');
  const estLm = surplus.reduce((sum, s) => sum + (-quote(S.market, s.id, -s.qty, E.fee(n)).cost), 0);
  const quickBar = surplus.length
    ? `<div class="row" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line);justify-content:space-between">
        <span class="small">Surplus products above Rite reserve: <b>${surplus.map(s => `${s.qty} ${CN[s.id].short}`).join(', ')}</b> (~${fmt(estLm)} Lm)</span>
        <button class="pri" data-a="quicksell" ${E.blockaded(n) ? 'disabled' : ''}>Sell Surplus Products</button>
      </div>`
    : '';
  return `<section class="card" style="grid-column:1/-1"><h2>Portfolio</h2>
  <div class="row" style="gap:28px"><div><span class="small mute">Net worth</span><div class="big">${fmt(worth)} Lm</div></div><div><span class="small mute">Treasury</span><div class="big" style="font-size:22px">${fmt(n.treasury)}</div></div><div><span class="small mute">Holdings</span><div class="big" style="font-size:22px">${fmt(total)}</div></div></div>
  <div class="alloc" aria-label="Allocation">${worth > 0 ? `<i style="width:${Math.max(0, n.treasury) / worth * 100}%;background:#ffd27a"></i>` + rows.map(r => `<i style="width:${r.val / worth * 100}%;background:${r.c.color}"></i>`).join('') : ''}</div>
  <div class="scroll"><table><thead><tr><th>Asset</th><th>Type</th><th class="n">Units</th><th class="n">Avg cost</th><th class="n">Price</th><th class="n">Value</th><th class="n">P/L</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td style="color:${r.c.color}">${r.c.short}${r.c.id === E.homeProd(n) ? ' ★' : ''}</td><td class="small mute">${r.c.cat === 'product' ? 'Product' : 'Raw'}</td><td class="n">${fmt(r.h.q)}</td><td class="n">${r.h.q && r.h.cost ? fmt(r.h.cost, 2) : '–'}</td><td class="n">${fmt(r.px, 2)}</td><td class="n">${fmt(r.val)}</td><td class="n ${r.pl >= 0 ? 'up' : 'dn'}">${r.h.q && r.h.cost ? sign(fmt(r.pl)) : '–'}</td></tr>`).join('')}
  </tbody></table></div>${quickBar}<p class="small mute">★ produced by your homeworld (+${E.production(n)} a turn, at no cost). Gold in the bar is Lumen in the treasury. Refined products carry the cost of their inputs and processing fee.</p></section>`;
}
function mktItemBtn(n, x) {
  const ch = change(x.id), p = PLANTS[x.id];
  const sub = p ? `Forged · hold ${fmt(n.hold[x.id].q)}` : `You hold ${fmt(n.hold[x.id].q)}`;
  return `<button class="comm" data-comm="${x.id}" aria-pressed="${x.id === S.comm}"><span><b style="color:${x.color}">${x.name}</b><br><span class="small mute">${sub}</span></span><span><span class="px">${fmt(S.market.p[x.id], 2)}</span><br><span class="small ${ch >= 0 ? 'up' : 'dn'}">${sign(ch.toFixed(1))}% · 10 ticks</span></span>${spark(x.id)}</button>`;
}
function maxAffordableQty(n, id) {
  const f = E.fee(n);
  if (E.blockaded(n) || n.treasury <= 0) return 0;
  let lo = 0, hi = Math.max(1, Math.floor(n.treasury / Math.max(1, S.market.p[id])) + 1);
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (!E.canTrade(n, id, mid, quote(S.market, id, mid, f))) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
function tradeBlockNote(n, id, qty, f) {
  if (!(qty > 0)) return 'Enter at least 1 unit to trade.';
  const q = quote(S.market, id, qty, f), qs = quote(S.market, id, -qty, f);
  const buyErr = E.canTrade(n, id, qty, q), sellErr = E.canTrade(n, id, -qty, qs);
  const notes = [];
  if (buyErr) {
    const mb = maxAffordableQty(n, id);
    notes.push(`Buy locked: ${buyErr}${mb > 0 ? ` (max affordable: ${mb})` : ''}`);
  }
  if (sellErr) notes.push(`Sell locked: ${sellErr}`);
  return notes.join(' · ');
}
function vMarket() {
  const n = S.nation, c = CN[S.comm], f = E.fee(n), q = quote(S.market, c.id, S.qty, f), qs = quote(S.market, c.id, -S.qty, f);
  const pl = PLANTS[c.id], adv = M.advice(S.market, c.id);
  const pctVsBase = ((S.market.p[c.id] / c.base) - 1) * 100;
  const maxBuy = maxAffordableQty(n, c.id), held = n.hold[c.id].q;
  const buyErr = !(S.qty > 0) ? 'Enter at least 1 unit.' : E.canTrade(n, c.id, S.qty, q);
  const sellErr = !(S.qty > 0) ? 'Enter at least 1 unit.' : E.canTrade(n, c.id, -S.qty, qs);
  const statusNote = tradeBlockNote(n, c.id, S.qty, f);
  const originNote = pl
    ? (() => {
        const feeLm = E.mfgFee(n, pl.id);
        const inVal = Object.entries(pl.in).reduce((s, [k, v]) => s + v * S.market.p[k], 0);
        const margin = S.market.p[c.id] - inVal - feeLm;
        return `<p class="small"><b>${esc(pl.app)}:</b> Forged in ${esc(pl.name)} (${costLine({ ...pl.in, lm: feeLm })}). Current spot margin over buying inputs: <b class="${margin >= 0 ? 'up' : 'dn'}">${sign(fmt(margin))} Lm/unit</b>.</p>`;
      })()
    : `<p class="small mute">Raw commodity harvested by Extractors (long-run base ~${fmt(c.base)} Lm).</p>`;
  return `<div class="grid2">${portfolio()}<section class="card"><h2>Lattice market</h2><p class="small mute">${C.isShared() ? 'Shared market: every signed-in leader trades here. Prices move every 5 minutes.' : 'Local market: prices move every 5 minutes and on each turn.'} Fee ${(f * 100).toFixed(1)}%. Big orders move the price against you.</p>
  ${E.blockaded(n) ? '<div class="alert">Your gates are blockaded. Trading reopens when the blockade lifts.</div>' : ''}
  <div class="mkt-sec">Raw Commodities</div>
  ${RAW_COMMODITIES.map(x => mktItemBtn(n, x)).join('')}
  <div class="mkt-sec">Manufactured &amp; Metallurgical Products</div>
  ${PRODUCTS.map(x => mktItemBtn(n, x)).join('')}
  </section>
  <section class="card"><h3 style="color:${c.color}">${c.name}</h3>${originNote}<div class="chart" id="chart"></div>
  <div class="row" style="justify-content:space-between;margin-top:10px"><div class="qty"><button type="button" class="step" data-qset="1" aria-label="One unit">×1</button><button type="button" class="step" data-q="-1" aria-label="One fewer">−1</button><input id="qty" inputmode="numeric" value="${S.qty}" aria-label="Units"><button type="button" class="step" data-q="1" aria-label="One more">+1</button><button type="button" class="step ghost" data-qmax="buy" aria-label="Max affordable buy">Buy Max (${maxBuy})</button><button type="button" class="step ghost" data-qmax="sell" aria-label="All held units">Sell All (${held})</button></div>
  <span class="small mute">Treasury ${fmt(n.treasury)} Lm · Held ${fmt(held)}</span></div>
  <div class="row" style="margin-top:10px"><button type="button" class="pri${buyErr ? ' is-disabled' : ''}" aria-disabled="${buyErr ? 'true' : 'false'}" data-trade="buy">Buy · ${fmt(q.cost)} Lm</button><button type="button" class="${sellErr ? 'is-disabled' : ''}" aria-disabled="${sellErr ? 'true' : 'false'}" data-trade="sell">Sell · ${fmt(-qs.cost)} Lm</button></div>
  <p class="small mute" id="trade-status" style="margin:6px 0 4px;${statusNote ? 'color:#ffd27a' : 'display:none'}">${esc(statusNote)}</p>
  <p class="small mute" id="trade-avg" style="margin-bottom:4px">Average fill: buy ${fmt(q.avg, 2)}, sell ${fmt(qs.avg, 2)} · Net after ${(f * 100).toFixed(1)}% fee: buy ${fmt(q.cost / Math.max(1, S.qty), 2)}/u, sell ${fmt(-qs.cost / Math.max(1, S.qty), 2)}/u.</p>
  <p class="small mute" style="margin-top:0">Desk call: <b>${esc(adv.call)}</b> (${sign(pctVsBase.toFixed(0))}% vs ~${fmt(c.base)} Lm long-run base).</p></section>
  <section class="card" style="grid-column:1/-1"><h3>Lattice wire</h3>${S.market.ev.length ? S.market.ev.map(e => `<div class="log">${esc(e.text)}</div>`).join('') : '<p class="mute">Quiet lanes. No market news yet.</p>'}</section>
  <section class="card" style="grid-column:1/-1"><h3>Trading Guide · Buying, Selling &amp; Spread</h3>
    <p class="small"><b>Why is the sell price always lower than the buy price?</b> Yes, that is normal. Every trade has two layers of spread: a <b>${(f * 100).toFixed(1)}% exchange fee</b> on both sides (you pay +${(f * 100).toFixed(1)}% to buy and keep −${(f * 100).toFixed(1)}% when selling) plus <b>order slippage</b> (buying pushes the price up as you buy; selling pushes it down). Because of this ~${(f * 200).toFixed(1)}%+ round-trip gap, buying and immediately selling always loses Lumen.</p>
    <ul class="small" style="margin:6px 0 0;padding-left:18px;line-height:1.6">
      <li><b>Buy low, sell spikes:</b> Prices fluctuate every 5 minutes (or turn) around a long-run base and slowly drift back. Watch the Exchange Desk calls: <b>Buy</b> when price drops <b>15%+ below base</b>, and <b>Sell</b> when price surges <b>20%+ above base</b>.</li>
      <li><b>Sell free harvest &amp; refined goods:</b> Homeworld Extractors harvest raw stock at zero Lumen cost. Better yet, refine raw goods inside <b>Build → Metallurgy</b> and use <b>Sell Surplus Products</b> in your Portfolio when refined margins are green.</li>
      <li><b>Watch batch size &amp; lower fees:</b> Huge single orders cause heavy slippage (especially in thinner-liquidity refined products)—sell large stockpiles in smaller batches. Build a <b>Gate Exchange</b> (−0.5% fee) or follow <b>The Wayfare</b> (0.5% fee) to narrow the spread.</li>
    </ul>
  </section></div>`;
}
function drawChart() {
  const el = $('chart'); if (!el) return;
  const W = el.clientWidth, H = el.clientHeight, a = S.market?.h?.[S.comm], c = CN[S.comm];
  if (W < 70 || H < 40 || !a?.length || !c) return;
  const mn = Math.min(...a), mx = Math.max(...a), pad = (mx - mn) * 0.1 || 1, lo = mn - pad, hi = mx + pad, L = 48, B = 20, denom = Math.max(1, a.length - 1);
  const x = i => L + i / denom * (W - L - 6), y = v => 6 + (hi - v) / (hi - lo) * (H - B - 6);
  const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
  const line = a.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${c.name} price history">
  ${ticks.map(t => `<line x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="#1f2d45"/><text x="${L - 6}" y="${y(t) + 4}" fill="#8a99b2" font-size="11" text-anchor="end">${fmt(t)}</text>`).join('')}
  <polygon points="${L},${H - B} ${line} ${x(a.length - 1)},${H - B}" fill="${c.color}22"/><polyline points="${line}" fill="none" stroke="${c.color}" stroke-width="2"/>
  <circle cx="${x(a.length - 1)}" cy="${y(a[a.length - 1])}" r="4" fill="${c.color}"/>
  <text x="${L}" y="${H - 4}" fill="#8a99b2" font-size="11">${a.length} ticks ago</text><text x="${W - 4}" y="${H - 4}" fill="#8a99b2" font-size="11" text-anchor="end">now</text></svg>`;
}
async function doTrade(side) {
  if (S.busy) return; const n = S.nation, id = S.comm, qty = side === 'buy' ? S.qty : -S.qty;
  if (!(S.qty > 0)) { audio.cue('alert'); return toast('Enter a number of units.'); }
  const preQ = quote(S.market, id, qty, E.fee(n));
  const preErr = E.canTrade(n, id, qty, preQ);
  if (preErr) {
    audio.cue('alert');
    const mb = side === 'buy' ? maxAffordableQty(n, id) : n.hold[id].q;
    return toast(`${preErr}${mb > 0 ? ` (tap ${side === 'buy' ? `Buy Max (${mb})` : `Sell All (${mb})`})` : ''}`);
  }
  S.busy = true;
  try {
    const res = await C.marketTrade(m => { const q = quote(m, id, qty, E.fee(n)); const err = E.canTrade(n, id, qty, q); if (err) return { err }; trade(m, id, qty, E.fee(n)); return { q, m: structuredClone(m) }; });
    if (res.err) { audio.cue('alert'); toast(res.err); } else { E.settle(n, id, qty, res.q); S.market = res.m; audio.cue('trade'); await persist(); toast(`${side === 'buy' ? 'Bought' : 'Sold'} ${S.qty} at ${fmt(res.q.avg, 2)}`); }
  } catch (e) { console.error(e); toast('The trade did not go through. Try again.'); }
  S.busy = false; render();
}
async function doQuickSell() {
  if (S.busy) return; const n = S.nation;
  if (E.blockaded(n)) return toast('Your gates are blockaded.');
  const items = E.surplusForSale(n, 'product');
  if (!items.length) return toast('No surplus products above Rite reserves.');
  S.busy = true;
  let units = 0, earned = 0;
  try {
    for (const s of items) {
      const res = await C.marketTrade(m => {
        const q = quote(m, s.id, -s.qty, E.fee(n));
        const err = E.canTrade(n, s.id, -s.qty, q);
        if (err) return { err };
        trade(m, s.id, -s.qty, E.fee(n));
        return { q, m: structuredClone(m) };
      });
      if (res.err) { toast(res.err); break; }
      E.settle(n, s.id, -s.qty, res.q);
      S.market = res.m;
      units += s.qty;
      earned += -res.q.cost;
    }
    if (units > 0) { audio.cue('trade'); await persist(); toast(`Sold ${units} surplus units for ${fmt(earned)} Lm`); }
  } catch (e) { console.error(e); toast('Quick-sell interrupted. Try again.'); }
  S.busy = false; render();
}

/* ---------- projects ---------- */
const costLine = c => [c.lm ? `${fmt(c.lm)} Lm` : '', ...COMMODITIES.filter(x => c[x.id]).map(x => `${c[x.id]} ${x.short}`)].filter(Boolean).join(' · ');
function vExtractors() {
  const n = S.nation, out = E.output(n), eff = Math.round(E.efficiency(n) * 100), slots = siteSlots(n.tier);
  const sites = n.sites.map((x, i) => { const e = EXTRACTORS[x.type], c = CN[x.type], err = E.canUpgrade(n, i);
    return `<div class="proj"><div><b style="color:${c.color}">${e.name}</b> · level ${x.lvl}${x.type === E.homeProd(n) ? ' <span class="tag">homeworld +50%</span>' : ''}<br><span class="small">${esc(e.verb)}</span></div>
    <div class="row">${x.lvl < EXTRACTOR_MAX_LVL ? `<button data-up="${i}" ${err ? 'disabled' : ''}>Upgrade · ${costLine(E.siteCost(x.type, x.lvl + 1))}</button>${err ? `<span class="small mute">${esc(err)}</span>` : ''}` : '<span class="tag">Max level</span>'}</div></div>`; }).join('');
  const newer = Object.entries(EXTRACTORS).map(([k, e]) => { const err = E.canSite(n, k);
    return `<button class="newsite" data-site="${k}" ${err ? 'disabled' : ''} style="color:${CN[k].color}"><b>${e.name}</b><span class="small" style="color:var(--ink)">${costLine(E.siteCost(k, 1))}</span>${err ? `<span class="small mute">${esc(err)}</span>` : ''}</button>`; }).join('');
  return `<section class="card"><h2>Extractors</h2>
  <p>Farm the four raw resources. Every decision, industrial plant, project, ship and ascension rite draws on them.</p>
  <div class="row small" style="gap:18px"><span>Sites <b>${n.sites.length}/${slots}</b></span><span>Power <b>${E.gridPower(n)}</b> for <b>${E.siteLevels(n)}</b> levels</span><span>Efficiency <b class="${eff < 100 ? 'dn' : 'up'}">${eff}%</b></span></div>
  ${eff < 100 ? '<p class="small dn">Not enough Energy to run every level at full output. Raise Energy Output or build a Mirror Array.</p>' : '<p class="small mute">Each level draws 1 power; you get 1 power per 4 Energy Output.</p>'}
  <p class="small">Per turn: ${RAW_COMMODITIES.filter(c => out[c.id]).map(c => `<b style="color:${c.color}">+${out[c.id]} ${c.short}</b>`).join(' · ') || 'nothing'}</p>
  ${sites}<h3 style="margin-top:14px">Open a new site</h3><div class="sitegrid">${newer}</div></section>`;
}
function vPlants() {
  const n = S.nation;
  const riteLockHtml = !n.ascended ? `<div class="row" style="justify-content:space-between;padding:10px 12px;border-radius:10px;background:#0f1828;border:1px solid var(--line);margin-bottom:10px">
    <div style="flex:1 1 240px"><b>Rite Stockpile Lock</b><br><span class="small mute">${n.protectRite ? 'ON — Auto-run plants pause before spending stocks reserved for your next Ascension Rite.' : 'OFF — Auto-run plants consume all available stock up to facility level.'}</span></div>
    <button class="${n.protectRite ? 'pri' : 'ghost'}" data-a="protectrite">${n.protectRite ? 'Lock: ON' : 'Lock: OFF'}</button>
  </div>` : '';
  const rows = Object.values(PLANTS).map(p => {
    const c = CN[p.id], st = n.plants?.[p.id] || { lvl: 0, auto: false };
    const locked = p.tier > n.tier, feeLm = E.mfgFee(n, p.id), yld = Math.round(E.mfgYieldRate(n, p.id) * 100);
    const inVal = Object.entries(p.in).reduce((s, [k, v]) => s + v * S.market.p[k], 0);
    const px = S.market.p[p.id], margin = px - inVal - feeLm;
    const upErr = E.canBuildPlant(n, p.id), maxB = E.maxManufacture(n, p.id);
    const safeAuto = E.safeAutoBatches(n, p.id);
    const upCost = st.lvl < PLANT_MAX_LVL ? costLine(E.plantCost(p.id, st.lvl + 1)) : '';
    const recipeTxt = `${costLine({ ...p.in, lm: feeLm })} → 1 ${c.short}`;
    let ctrl = '';
    if (locked) {
      ctrl = `<span class="small mute">Unlocks at ${TIERS[p.tier - 1].name}</span>`;
    } else if (st.lvl < 1) {
      ctrl = `<button class="${upErr ? '' : 'pri'}" data-plant-up="${p.id}" ${upErr ? 'disabled' : ''}>Build · ${upCost}</button>${upErr ? `<span class="small mute">${esc(upErr)}</span>` : ''}`;
    } else {
      ctrl = `<button class="${maxB >= 1 ? 'pri' : ''}" data-mfg="${p.id}" data-batch="1" ${maxB < 1 ? 'disabled' : ''}>Craft ×1</button>
        <button data-mfg="${p.id}" data-batch="5" ${maxB < 5 ? 'disabled' : ''}>×5</button>
        <button data-mfg="${p.id}" data-batch="${Math.max(1, maxB)}" ${maxB < 1 ? 'disabled' : ''}>×Max (${maxB})</button>
        <button class="${st.auto ? 'pri' : 'ghost'}" data-plant-auto="${p.id}">${st.auto ? `Auto: ON (${st.lvl}/turn)` : 'Auto: OFF'}</button>
        ${st.auto && n.protectRite && !n.ascended && safeAuto === 0 && maxB > 0 ? '<span class="tag dec-strained">Paused for Rite</span>' : ''}
        ${st.lvl < PLANT_MAX_LVL ? `<button class="ghost" data-plant-up="${p.id}" ${upErr ? 'disabled' : ''}>Lv ${st.lvl + 1} · ${upCost}</button>` : '<span class="tag">Max level</span>'}`;
    }
    return `<div class="plant ${locked ? 'locked' : ''}">
      <div class="plant-head">
        <div><b style="color:${c.color}">${p.name}</b> ${st.lvl > 0 ? `· level ${st.lvl}` : ''} <span class="tag">${esc(p.app)}</span>${yld > 0 ? ` <span class="tag" style="color:var(--good)">+${yld}% yield</span>` : ''}<br>
        <span class="small">${esc(p.verb)} (held: <b>${fmt(n.hold[p.id].q)}</b> ${c.short}).</span></div>
      </div>
      <div class="small mute" style="margin-top:4px">Recipe: <b>${recipeTxt}</b> · Market ${fmt(px)} Lm (<span class="${margin >= 0 ? 'up' : 'dn'}">${sign(fmt(margin))} Lm</span> over spot inputs)</div>
      <div class="plant-ctrl">${ctrl}</div>
    </div>`;
  }).join('');
  return `<section class="card"><h2>Metallurgy &amp; Industrial Plants</h2>
  <p>Upgrade raw materials into high-value industrial products for market profit, advanced projects, and Type III / Third Ascension rites. Upgrading facilities cuts processing fees and boosts metallurgical recovery yield.</p>
  ${riteLockHtml}${rows}</section>`;
}
function vBuild() { return `<div class="grid2"><div>${vExtractors()}${vPlants()}</div><div>${vProjects()}</div></div>`; }
function vProjects() {
  const n = S.nation, b = n.projects.building, ready = E.tierReady(n);
  const cur = n.tier < 3 ? `To reach ${TIERS[n.tier].name}: ${fmt(ready.need)} AP ${ready.ap ? '(done)' : `(you have ${fmt(n.ap)})`} and ${PROJECTS_PER_TIER} working ${TIERS[n.tier - 1].name} projects${ready.proj ? ' (done)' : ''}.`
    : n.ascended ? 'The Third Ascension is complete. Extragalactic Horizon Works are open below.' : `For the Third Ascension: ${fmt(ASCENSION_AT)} AP and ${PROJECTS_PER_TIER} working Type III projects.`;
  const rite = n.ascended ? '' : `<p>The ascension rite consumes ${Object.entries(E.riteFor(n)).map(([k, v]) => `<b class="${n.hold[k].q >= v ? 'up' : 'dn'}">${fmt(n.hold[k].q)}/${v} ${CN[k].short}</b>`).join(' · ')}.</p>`;
  const card = p => {
    const st = E.projectStatus(n, p), err = st === 'available' ? E.canBuild(n, p) : '';
    const lockMsg = p.t === 4 ? 'Unlocks after Third Ascension' : `Unlocks at ${TIERS[p.t - 1].name}`;
    const btn = st === 'available' ? `<button class="${err ? '' : 'pri'}" data-build="${p.id}" ${err ? 'disabled' : ''}>Build</button>${err ? `<span class="small mute">${esc(err)}</span>` : ''}`
      : st === 'building' ? `<span class="tag">Building · ${b.left} turn${b.left > 1 ? 's' : ''} left</span>`
      : st === 'done' ? '<span class="tag" style="color:var(--good)">Working</span>'
      : st === 'disabled' ? `<span class="tag f">Damaged</span><button data-repair="${p.id}">Repair · ${fmt(Math.round(p.cost.lm * 0.4))} Lm</button>` : `<span class="small mute">${lockMsg}</span>`;
    return `<div class="proj ${st}"><div><b>${esc(p.name)}</b><br><span class="small">${esc(p.desc)}</span><br><span class="small mute">${costLine(p.cost)} · ${p.turns} turns</span></div><div class="row">${btn}</div></div>`;
  };
  return `<section class="card"><h2>Projects</h2><p>${cur}</p>${rite}<p class="small mute">One project builds at a time. Pick the ones that fit your path: energy, trade or war. Damaged projects stop working until repaired.</p>
  ${b ? `<div class="ev">Under construction: <b>${esc(E.projectById(b.id).name)}</b>, ${b.left} turn${b.left > 1 ? 's' : ''} left.</div>` : ''}</section>
  ${[1, 2, 3].map(t => `<section class="card"><h3>${TIERS[t - 1].name} · ${TIERS[t - 1].sub}</h3>${PROJECTS.filter(p => p.t === t).map(card).join('')}</section>`).join('')}
  <section class="card horizon-card"><div class="row" style="justify-content:space-between;margin-bottom:4px"><h3>Extragalactic Horizon Works</h3><span class="tag">${n.ascended ? 'Ascended · Unlocked' : 'Post-Ascension'}</span></div>
  <p class="small mute">Endgame works built beyond the Third Ascension to end Type III energy bleed, surge passive AP, and seed the Void Ark.</p>
  ${HORIZON_WORKS.map(card).join('')}</section>
  <section class="card"><h3>Fund the Ascension</h3><p class="small">Turn Lumen straight into progress: ${E.AP_COST * n.tier} Lumen per Ascension Point at ${TIERS[n.tier - 1].name}.</p>
  <div class="row">${[10, 50].map(p => { const lm = p * E.AP_COST * n.tier, an = E.fundAnti(n, p); return `<button data-fund="${p}" ${lm > n.treasury || an > n.hold.anti.q ? 'disabled' : ''}>+${p} AP · ${fmt(lm)} Lm, ${an} Anti</button>`; }).join('')}</div>
  <p class="small mute">Lumen is an in-game currency only. It can't be bought, sold or cashed out.</p></section>`;
}

/* ---------- fleet ---------- */
function vFleet() {
  const n = S.nation, m = E.mods(n), yard = !!m.yard, P = E.power(n), guard = E.homeGuard(n);
  const shipRow = t => { const s = SHIPS[t], c = E.shipCost(n, t);
    return `<div class="proj"><div><b>${s.name}</b> · you have ${n.fleet[t]}<br><span class="small">Attack ${s.atk} · Hull ${s.hp} · strong against ${SHIPS[s.beats].name}s · upkeep ${s.upkeep} Lm</span><br><span class="small mute">${costLine(c)}</span></div>
    <div class="row">${[1, 5].map(q => `<button data-ship="${t}" data-n="${q}" ${E.canBuy(n, t, q) ? 'disabled' : ''}>+${q}</button>`).join('')}</div></div>`; };
  const rv = S.target && n.rivals.find(r => r.id === S.target);
  const rivals = n.rivals.map(r => {
    const Q = E.rivalPower(r), inRange = Q >= P * 0.5 && Q <= P * 2;
    const isFed = r.status === 'federated', isVas = r.status === 'vassal', isPact = r.status === 'pact' && r.pactUntil > n.turn;
    const statusBadge = isFed
      ? '<span class="tag dip-fed">Accord Member · +2 AP/turn</span>'
      : isVas
        ? `<span class="tag dip-vas">Vassal · +${120 * n.tier} Lm &amp; +${2 * n.tier} ${CN[r.prod].short}/turn</span>`
        : isPact
          ? `<span class="tag dip-pact">Pact · ${r.pactUntil - n.turn} turns left</span>`
          : '';
    const atkBtn = !yard ? '' : isFed || isVas
      ? ''
      : isPact
        ? '<button disabled>Under Pact</button>'
        : `<button data-target="${r.id}" ${inRange ? '' : 'disabled'}>${inRange ? 'Plan attack' : Q < P * 0.5 ? 'Too weak' : 'Too strong'}</button>`;
    const pactErr = E.canPact(n, r), fedErr = E.canFederate(n, r), subErr = E.canSubjugate(n, r);
    const dipBtns = (!isFed && !isVas && !isPact ? `<button class="ghost" data-pact="${r.id}" ${pactErr ? `disabled title="${esc(pactErr)}"` : ''}>Pact · ${costLine(E.pactCost(n, r))}</button>` : '')
      + ((n.tier >= 3 || n.ascended) && !isFed && !isVas
        ? `<button class="ghost" data-federate="${r.id}" ${fedErr ? `disabled title="${esc(fedErr)}"` : ''}>Federate</button><button class="ghost" data-subjugate="${r.id}" ${subErr ? `disabled title="${esc(subErr)}"` : ''}>Subjugate</button>`
        : '');
    return `<div class="proj"><div><b style="color:${DOCTRINES[r.doctrine].color}">${entBtn('rival', r.name, r.name, { id: r.id })}</b> ${statusBadge}<br><span class="small">Power ${fmt(Q)} · ${count(r.fleet)} ships · produces ${CN[r.prod].short} · hostility ${Math.round(r.hostility)}</span>${r.calmUntil > n.turn ? `<br><span class="small up">Blockaded for ${r.calmUntil - n.turn} turns</span>` : ''}</div>
    <div class="row">${atkBtn}${dipBtns}</div></div>`;
  }).join('');
  const plan = rv ? (() => { const err = E.canLaunch(n, rv, S.mission, S.send);
    return `<section class="card" id="plan"><h3>Attack ${entBtn('rival', rv.name, rv.name, { id: rv.id })}</h3><p class="small mute">Their fleet: ${fleetLine(rv.fleet)}. Your power ${fmt(P)}, theirs ${fmt(E.rivalPower(rv))}.</p>
    <div class="row">${Object.entries(MISSIONS).map(([k, x]) => `<button data-mission="${k}" aria-pressed="${S.mission === k}" class="${S.mission === k ? 'pri' : ''}">${x.name}</button>`).join('')}</div>
    <p class="small">${esc(MISSIONS[S.mission].desc)}</p>
    ${TYPES.map(t => `<div class="sbar"><span>${SHIPS[t].name}s</span><input type="range" id="send-${t}" min="0" max="${n.fleet[t]}" value="${Math.min(S.send[t], n.fleet[t])}" aria-label="${SHIPS[t].name}s to send"><span>${Math.min(S.send[t], n.fleet[t])}</span></div>`).join('')}
    <p class="small mute">Fuel: 1 Helium-3 per 4 ships (you have ${n.hold.he3.q}). Arrives in ${Math.max(1, 2 + m.travel)} turns.${n.stats.civil > 60 ? ' War weariness: −2 Stability when you launch.' : ''}</p>
    <div class="row"><button class="pri" data-a="launch" ${err ? 'disabled' : ''}>Launch</button><button class="ghost" data-a="all">Send everything</button><button class="ghost" data-a="cancelplan">Cancel</button></div><p class="small dn" id="planerr">${esc(err)}</p></section>`; })() : '';
  return `<div class="grid2"><section class="card"><h2>Fleet</h2>
  <p class="small">Home guard: ${fleetLine(guard)}, always defending and never lost for good. Defence ×${E.defenceMod(n).toFixed(2)}, attack ×${E.attackMod(n).toFixed(2)} (morale from Stability). Raid Vaults shield <b>${Math.round(E.vaultRatio(n) * 100)}%</b> of loot.</p>
  ${n.turn <= PROTECT_TURNS ? `<p class="small up">Founding protection: rivals can't attack you until turn ${PROTECT_TURNS + 1}.</p>` : n.shieldUntil > n.turn ? `<p class="small up">Shielded after the last attack for ${n.shieldUntil - n.turn} turns.</p>` : ''}
  ${yard ? `<p class="small mute">Ships ${count(n.fleet) + E.inTransit(n)} / ${E.fleetCap(n)} · upkeep ${E.upkeep(n)} Lm and ${Math.ceil(count(n.fleet) / FUEL_PER_SHIPS)} He-3 a turn (you hold ${n.hold.he3.q}).</p>${n.fuelStarved ? '<p class="small dn">Out of fuel: attack and defence are down by a quarter.</p>' : ''}${TYPES.map(shipRow).join('')}` : '<p>Build a <b>Naval Yard</b> in Projects to commission ships and launch missions. Until then, your home guard and a Planetary Shield are your defence.</p>'}</section>
  <section class="card"><h2>Threats and missions</h2>
  ${n.incoming.map(x => { const rv = n.rivals.find(r => r.id === x.rv); return `<div class="alert">${entBtn('rival', rv.name, rv.name, { id: rv.id })}: ${x.kind} with ${fleetLine(x.ships)}, arriving in ${x.arrive - n.turn} turn${x.arrive - n.turn > 1 ? 's' : ''}.</div>`; }).join('') || '<p class="mute small">No hostile fleets inbound.</p>'}
  ${n.missions.map(x => { const rv = n.rivals.find(r => r.id === x.rv); return `<div class="ev">Your ${x.kind} on ${entBtn('rival', rv.name, rv.name, { id: rv.id })} (${fleetLine(x.ships)}) arrives in ${x.arrive - n.turn} turn${x.arrive - n.turn > 1 ? 's' : ''}.</div>`; }).join('')}
  <p class="small mute">Raiders beat Dreadnoughts, Lancers beat Raiders, Dreadnoughts beat Lancers.</p></section>
  ${plan}
  <section class="card"><h2>Rival nations</h2><p class="small mute">Tap any rival name for their full diplomatic &amp; military dossier. Attack nations within 50%–200% of your power (${fmt(P)}), or sign 10-turn non-aggression pacts. ${(n.tier >= 3 || n.ascended) ? 'In Type III+, Federate peaceful neighbors (4,500 Lm, 3 Cryo-Cond, 2 Phase Cores · Hostility ≤ 35 · Trust ≥ 60) or Subjugate weaker rivals (20 He-3 · 1.35× power).' : ''}</p>${rivals}</section>
  <section class="card"><h2>Battle reports</h2>${n.reports.length ? n.reports.map(r => `<div class="log"><span class="small mute">Turn ${r.t}</span> <b class="${r.win ? 'up' : 'dn'}">${linkTxt(r.title)}</b>${r.lines.map(l => `<br><span class="small">${linkTxt(l)}</span>`).join('')}</div>`).join('') : '<p class="mute">No battles yet.</p>'}</section></div>`;
}

/* ---------- nation ---------- */
function compass(n) {
  const { hub, exp } = E.axes(n.stats), cx = Math.max(5, Math.min(95, 50 + exp / 2)), cy = Math.max(5, Math.min(95, 50 - hub / 2));
  const q = (x, y, id) => `<text x="${x}" y="${y}" fill="${DOCTRINES[id].color}" font-size="5" text-anchor="middle">${DOCTRINES[id].name.replace('The ', '')}</text>`;
  return `<svg class="compass" viewBox="0 0 100 100" font-family="system-ui,sans-serif" role="img" aria-label="Doctrine compass"><rect x="1" y="1" width="98" height="98" rx="4" fill="#0b111d" stroke="#1f2d45"/>
  <line x1="50" y1="2" x2="50" y2="98" stroke="#1f2d45"/><line x1="2" y1="50" x2="98" y2="50" stroke="#1f2d45"/><rect x="40" y="40" width="20" height="20" fill="#e8e2d011" stroke="#e8e2d044" stroke-dasharray="1 1"/>
  ${q(25, 12, 'vigil')}${q(75, 12, 'forge')}${q(25, 93, 'commons')}${q(75, 93, 'wayfare')}<text x="50" y="62.5" fill="#e8e2d0aa" font-size="3.5" text-anchor="middle">Concord</text>
  <text x="3" y="48" fill="#8a99b2" font-size="3.5">Stewardship</text><text x="97" y="48" fill="#8a99b2" font-size="3.5" text-anchor="end">Expansion</text><text x="52" y="6" fill="#8a99b2" font-size="3.5">Hub</text><text x="52" y="97" fill="#8a99b2" font-size="3.5">Web</text>
  <circle cx="${cx}" cy="${cy}" r="3" fill="#ff7a3d" stroke="#fff" stroke-width=".6"/></svg>`;
}
function vDossier(n) {
  const w = HOMEWORLDS[n.world];
  const worldTitle = E.sectorName(n, S.data, 1) || w.name;
  const sysTitle = E.sectorName(n, S.data, 2) || 'Home Star System';
  const reachTitle = E.sectorName(n, S.data, 3) || 'Outer Reach';
  const doneIds = new Set(n.projects.done);
  const doneByTier = t => PROJECTS.filter(p => p.t === t && doneIds.has(p.id)).map(p => p.name);
  const hasYard = doneIds.has('yard') && !n.projects.disabled.includes('yard');

  const h1 = true;
  const h2 = n.tier >= 2 || n.ap >= 150;
  const h3 = n.turn > PROTECT_TURNS || hasYard;
  const h4 = n.tier >= 3 || n.ap >= 900;
  const h5 = n.ascended;
  const h5Ping = !h5 && n.ap >= 2400;
  const unlocked = [h1, h2, h3, h4, h5].filter(Boolean).length;

  const ring = (r, on, color, dash = '') => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${on ? color : '#1f2d45'}" stroke-width="${on ? '1.3' : '0.8'}" ${dash ? `stroke-dasharray="${dash}"` : ''} opacity="${on ? '0.85' : '0.45'}"/>`;
  const rivalDots = h3 ? n.rivals.map((rv, idx) => {
    const ang = (idx / n.rivals.length) * Math.PI * 2 - Math.PI / 2;
    const rx = (100 + Math.cos(ang) * 54).toFixed(1), ry = (100 + Math.sin(ang) * 54).toFixed(1);
    return `<circle cx="${rx}" cy="${ry}" r="3.2" fill="${DOCTRINES[rv.doctrine].color}"/><title>${esc(rv.name)}</title>`;
  }).join('') : '';
  const beyondDots = (h5 || h5Ping) ? [28, 145, 225, 315].map(deg => {
    const rad = deg * Math.PI / 180, rx = (100 + Math.cos(rad) * 90).toFixed(1), ry = (100 + Math.sin(rad) * 90).toFixed(1);
    return `<circle cx="${rx}" cy="${ry}" r="${h5 ? 2.6 : 1.8}" fill="#e7a6ff" opacity="${h5 ? 0.95 : 0.55}"/>`;
  }).join('') : '';
  const mapSvg = `<svg class="dossier-map" viewBox="0 0 200 200" role="img" aria-label="Stellar dossier horizon chart">
    <rect x="2" y="2" width="196" height="196" rx="10" fill="#070c16" stroke="#1f2d45"/>
    ${ring(90, h5, '#e7a6ff', h5 ? '' : '3 3')}
    ${ring(72, h4, '#ffd27a', h4 ? '' : '2 3')}
    ${ring(54, h3, '#7fd6ff', h3 ? '' : '2 3')}
    ${ring(34, h2, '#ff7a3d', h2 ? '' : '2 3')}
    ${ring(16, h1, CN[w.prod].color)}
    <circle cx="100" cy="100" r="5" fill="${CN[w.prod].color}"/>
    ${h2 ? '<circle cx="116" cy="84" r="2.8" fill="#ffd27a"/><circle cx="78" cy="118" r="2.2" fill="#7fd6ff"/>' : ''}
    ${rivalDots}
    ${h4 ? '<circle cx="152" cy="48" r="3" fill="#ffd27a"/><circle cx="48" cy="152" r="3" fill="#ffd27a"/>' : ''}
    ${beyondDots}
    <text x="100" y="191" fill="#8a99b2" font-size="7" text-anchor="middle">${h5 ? 'Extragalactic Horizon Charted' : h4 ? 'Galactic Edge Surveyed' : h3 ? 'Rival Lanes Mapped' : h2 ? 'Star System Charted' : 'Planetary Cradle'}</text>
  </svg>`;

  const t1 = doneByTier(1), t2 = doneByTier(2), t3 = doneByTier(3);
  const items = [
    {
      on: true, cls: 'on', title: `I. Planetary Cradle · ${worldTitle}`, badge: 'Type I · Planetary',
      body: `${w.name} (${w.story}) Running ${n.sites.length}/${siteSlots(n.tier)} extractor sites yielding +${E.production(n)} ${CN[w.prod].name}/turn.${t1.length ? ` Planetary works: ${t1.join(', ')}.` : ''}`,
    },
    {
      on: h2, cls: h2 ? 'on' : 'locked', title: `II. Star System · ${h2 ? sysTitle : 'Uncharted Orbitals'}`, badge: h2 ? 'Type II · Stellar' : '150 AP or Type II',
      body: h2
        ? `Deep-system telemetry locked on ${sysTitle}. Orbital belts support ${n.sites.filter(s => s.type !== w.prod).length || 'expanding'} off-world extractors.${t2.length ? ` Stellar works online: ${t2.join(', ')}.` : ' Ready for stellar-scale megastructures.'}`
        : 'Long-range orbital telemetry remains dark. Reach 150 Ascension Points or Type II (Stellar) to chart the wider star system.',
    },
    {
      on: h3, cls: h3 ? 'on' : 'locked', title: 'III. Sector Lanes & Rivals', badge: h3 ? `${n.rivals.length} Signals` : `Naval Yard or Turn ${PROTECT_TURNS + 1}`,
      body: h3
        ? n.rivals.map(rv => `${rv.name} (${DOCTRINES[rv.doctrine].name}, ${CN[rv.prod].short}, power ${fmt(E.rivalPower(rv))}${rv.calmUntil > n.turn ? ', blockaded' : ''})`).join(' · ')
        : `Relay silence holds across neighboring gates during founding protection. Build a Naval Yard or pass turn ${PROTECT_TURNS} to map rival sectors.`,
    },
    {
      on: h4, cls: h4 ? 'on' : 'locked', title: `IV. Galactic Rim · ${h4 ? reachTitle : 'Dark Sector'}`, badge: h4 ? 'Type III · Galactic' : '900 AP or Type III',
      body: h4
        ? `Relay beacons now span ${reachTitle} to the edge of the galactic disk.${t3.length ? ` Galactic works active: ${t3.join(', ')}.` : ' Outer rim gates await Type III projects.'}`
        : 'The outer spiral arms are silent. Reach 900 Ascension Points or Type III (Galactic) to survey the rim.',
    },
    {
      on: h5 || h5Ping, cls: h5 ? 'beyond' : 'locked', title: 'V. Beyond the Galactic Edge', badge: h5 ? 'Ascended · Charted' : h5Ping ? 'Signal Detected' : `${fmt(ASCENSION_AT)} AP · Ascension`,
      body: h5
        ? `Third Ascension achieved. Intergalactic dark-matter filaments and dormant beacons beyond the rim are now linked to ${n.name}'s Lattice.`
        : h5Ping
          ? `Faint carrier echoes detected beyond the galactic rim. Complete the Third Ascension (${fmt(ASCENSION_AT)} AP, two Type III projects, and the Ascension Rite) to cross the void.`
          : `Beyond the galactic halo lies the intergalactic dark. Complete the Third Ascension (${fmt(ASCENSION_AT)} AP) to map what waits outside the galaxy.`,
    },
  ];

  return `<section class="card" style="grid-column:1/-1">
    <div class="row" style="justify-content:space-between;margin-bottom:8px">
      <div><h2>Stellar Dossier</h2><p class="small mute" style="margin:0">Gradually expands from your homeworld to the edge of the galaxy and beyond (${unlocked}/5 horizons charted).</p></div>
      <span class="tag">${TIERS[n.tier - 1].name} · ${n.ascended ? 'Ascended' : TIERS[n.tier - 1].sub}</span>
    </div>
    <div class="dossier-grid">
      <div>${mapSvg}</div>
      <div class="horizons">${items.map(it => `<div class="horizon ${it.cls}"><div class="horizon-head"><b>${linkTxt(it.title)}</b><span class="tag">${esc(it.badge)}</span></div><p class="small" style="margin:0">${linkTxt(it.body)}</p></div>`).join('')}</div>
    </div>
  </section>`;
}
function vDecadenceCard(n) {
  if (!E.inDecadencePhase(n)) return '';
  const meta = DEC_META[n.decState] || DEC_META.vigorous;
  return `<section class="card" style="grid-column:1/-1">
    <div class="row" style="justify-content:space-between;margin-bottom:6px">
      <h2>Civic Cohesion &amp; Decadence</h2>
      <span class="tag dec-${n.decState}">${esc(meta.label)}</span>
    </div>
    <p class="${meta.cls === 'dn' ? 'small dn' : 'small'}">${esc(meta.desc)}</p>
    <div class="sbar"><span>Civic Trust</span><div class="bar"><i style="width:${n.civicTrust}%;background:var(--good)"></i></div><span>${Math.round(n.civicTrust)}</span></div>
    <div class="sbar"><span>Decadence Index</span><div class="bar"><i style="width:${n.decadence}%;background:${n.decadence >= 65 ? 'var(--bad)' : n.decadence >= 35 ? '#ffd27a' : 'var(--cold)'}"></i></div><span>${Math.round(n.decadence)}</span></div>
  </section>`;
}
function vLegacyCard(n) {
  const leg = n.legacy || { cycles: 0, boons: [], challenges: [], hall: [] };
  const canSeed = E.canSeedExpedition(n);
  if (!canSeed && !leg.boons.length && !(leg.challenges || []).length && !leg.hall.length && leg.cycles === 0) return '';
  const boonRow = leg.boons.length
    ? `<p class="small"><b>Active Legacy Boons:</b> ${leg.boons.map(id => `<span class="tag">${esc(LEGACY_BOONS.find(b => b.id === id)?.name || id)}</span>`).join(' ')}</p>`
    : '';
  const chRow = (leg.challenges || []).length
    ? `<p class="small"><b>Earned Cycle Focuses:</b> ${leg.challenges.map(id => `<span class="tag dip-fed">${esc(CYCLE_CHALLENGES.find(c => c.id === id)?.name || id)}</span>`).join(' ')}</p>`
    : '';
  const seedBlock = canSeed ? `<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
    <h3>Seed Expedition · New Cycle</h3>
    <p class="small mute">Your civilization is ready to launch an Extragalactic Seed Expedition. Choose one Legacy Boon to carry permanently into Cycle ${leg.cycles + 2} and set an optional Cycle Focus.</p>
    <div class="boon-grid">${LEGACY_BOONS.map(b => {
      const owned = leg.boons.includes(b.id);
      return `<button class="boon-btn" data-boon="${b.id}" aria-pressed="${S.seedBoon === b.id}"><b>${esc(b.name)}${owned ? ' <span class="tag" style="color:var(--good)">Active</span>' : ''}</b><span class="small mute">${esc(b.desc)}</span></button>`;
    }).join('')}</div>
    <p class="small" style="margin:12px 0 4px"><b>Next Cycle Focus</b></p>
    <div class="boon-grid">${CYCLE_CHALLENGES.map(c => {
      const done = (leg.challenges || []).includes(c.id);
      return `<button class="boon-btn" data-nextch="${c.id}" aria-pressed="${S.nextChallenge === c.id}"><b>${esc(c.name)}${done ? ' <span class="tag" style="color:var(--good)">Earned</span>' : ''}</b><span class="small mute">${esc(c.desc)}</span></button>`;
    }).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="pri" data-a="seed">${S.confirmSeed ? 'Tap again to launch Seed Expedition' : `Launch Seed Expedition (${LEGACY_BOONS.find(b => b.id === S.seedBoon)?.name})`}</button></div>
  </div>` : '';
  const hallBlock = leg.hall.length ? `<div style="margin-top:14px"><h3>Hall of Ages</h3><div class="scroll"><table><thead><tr><th>Civilization</th><th>Doctrine</th><th class="n">Turns</th><th class="n">AP</th><th class="n">Crises</th><th>Boon</th><th>Focus</th></tr></thead><tbody>
    ${leg.hall.map(h => `<tr><td>${esc(h.name)}</td><td class="small">${esc(DOCTRINES[h.doctrine]?.name || h.doctrine)}</td><td class="n">${fmt(h.turns)}</td><td class="n">${fmt(h.ap)}</td><td class="n">${fmt(h.crises || 0)}</td><td class="small">${esc(LEGACY_BOONS.find(b => b.id === h.boon)?.name || '–')}</td><td class="small">${esc(h.challenge ? (CYCLE_CHALLENGES.find(c => c.id === h.challenge)?.name || h.challenge) : '–')}</td></tr>`).join('')}
  </tbody></table></div></div>` : '';
  return `<section class="card" style="grid-column:1/-1">
    <div class="row" style="justify-content:space-between;margin-bottom:4px">
      <h2>Seed Legacy &amp; Hall of Ages</h2>
      <span class="tag">Cycle ${leg.cycles + 1}</span>
    </div>
    ${boonRow}${chRow}${seedBlock}${hallBlock}
  </section>`;
}
function vContactsCard(n) {
  const recList = Object.values(n.contacts || {}).sort((a, b) => (b.lastTurn || 0) - (a.lastTurn || 0));
  const rivalCards = n.rivals.map(r => {
    const st = r.status === 'federated' ? 'Accord Ally' : r.status === 'vassal' ? 'Vassal' : r.status === 'pact' && r.pactUntil > n.turn ? `Pact (${r.pactUntil - n.turn}t)` : `Hostility ${Math.round(r.hostility)}`;
    return `<div class="contact-item"><div>${entBtn('rival', r.name, r.name, { id: r.id })}</div><span class="small mute">${esc(DOCTRINES[r.doctrine].name)} · ${esc(CN[r.prod].short)} · ${esc(st)}</span></div>`;
  }).join('');
  const contactCards = recList.slice(0, 18).map(c => {
    const sub = [c.role, c.org, c.place].filter(Boolean).join(' · ') || { person: 'Persona', faction: 'Faction', place: 'Sector Locale' }[c.kind] || c.kind;
    return `<div class="contact-item"><div>${entBtn(c.kind, c.name, c.name, { role: c.role, org: c.org, place: c.place })}</div><span class="small mute">${esc(sub)}</span><span class="small mute">${c.count}× · turn ${c.lastTurn} (${esc(c.lastIssue)})</span></div>`;
  }).join('');
  return `<section class="card" style="grid-column:1/-1">
    <div class="row" style="justify-content:space-between;margin-bottom:4px">
      <h2>Network &amp; Contacts</h2>
      <span class="tag">${n.rivals.length} Rivals · ${recList.length} Contacts</span>
    </div>
    <p class="small mute">Tap any figure, faction, place, or rival to view your history and current interconnection.</p>
    <div class="mkt-sec" style="margin-top:8px">Council Offices</div>
    <div class="row" style="gap:10px 16px">${['Treasurer', 'Speaker', 'Marshal', 'Fleet Marshal', 'Office of Intelligence', 'Lattice Exchange desk'].map(nm => entBtn('office', nm, nm)).join('')}</div>
    <div class="mkt-sec">Sector Rivals</div>
    <div class="contacts-list">${rivalCards}</div>
    <div class="mkt-sec">Encountered Personas, Factions &amp; Locales</div>
    ${recList.length ? `<div class="contacts-list">${contactCards}</div>` : '<p class="small mute">Answer Council dispatches to log recurring personas, syndicates, and star locales here.</p>'}
  </section>`;
}
function vNation() {
  const n = S.nation, d = DOCTRINES[n.doctrine], w = HOMEWORLDS[n.world];
  const steps = [...TIERS.map(t => ({ name: t.name, sub: t.sub, at: E.tierAt(n, t.n), on: n.tier >= t.n })), { name: 'Ascension', sub: 'Galaxy', at: ASCENSION_AT, on: n.ascended }];
  const ch = n.challenge?.id && n.challenge.id !== 'none' ? CYCLE_CHALLENGES.find(c => c.id === n.challenge.id) : null;
  const chBadge = ch ? `<p class="small"><b>Cycle Focus:</b> ${esc(ch.name)} <span class="tag ${n.challenge.status === 'completed' ? 'dip-fed' : n.challenge.status === 'failed' ? 'dec-permanent' : ''}">${esc(n.challenge.status)}</span></p>` : '';
  return `<div class="grid2"><section class="card"><h2 style="color:${d.color}">${d.name}</h2><p class="kicker" style="color:var(--mute)">${d.title}${n.doctrine !== n.origin ? ` · founded as ${DOCTRINES[n.origin].name}` : ''}</p>
  ${compass(n)}<p class="small mute">Your doctrine drifts with your stats: freedoms pull you toward Web, Economy over Stability pulls you toward Expansion.</p>
  <p><b class="up">${esc(d.perk[0])}:</b> ${esc(d.perk[1])}<br><b class="dn">${esc(d.weak[0])}:</b> ${esc(d.weak[1])}</p></section>
  <section class="card"><h2>State of the civilization</h2><p class="small mute">${entBtn('homeworld', w.name, w.name)}: produces ${CN[w.prod].name}.</p>${chBadge}${statBars({ ...n.stats, ap: n.ap })}
  <p class="small mute" style="margin-top:10px">Each turn: ${sign(E.incomePerTurn(n))} Lumen after upkeep, +${E.production(n)} ${CN[w.prod].short}, +${E.passiveAP(n)} Ascension Points. Stability drifts toward a level set by your Economy and how balanced your freedoms are.</p>
  <h3 style="margin-top:16px">The climb</h3><div class="ladder">${steps.map(s => `<div class="${s.on ? 'on' : ''}"><b>${s.name}</b>${s.sub}<br><span class="mute">${fmt(s.at)} AP</span></div>`).join('')}</div>
  <p class="small mute">Each step also needs ${PROJECTS_PER_TIER} working projects from the stage before it.</p></section>
  ${vDecadenceCard(n)}
  ${vLegacyCard(n)}
  ${vDossier(n)}
  ${vContactsCard(n)}
  <section class="card"><h2>Chronicle</h2>${n.log.slice(0, 25).map(l => `<div class="log"><span class="small mute">Turn ${l.t}</span> ${linkTxt(l.text)}</div>`).join('') || '<p class="mute">No entries yet.</p>'}</section>
  <section class="card"><h2>Settings</h2>${account()}
  <p style="margin:14px 0 6px"><b>Dispatch hints</b></p><div class="row">${[['advisors', 'Advisors'], ['exact', 'Exact numbers'], ['off', 'None']].map(([k, l]) => `<button data-hints="${k}" class="${pref.hints === k ? 'pri' : ''}">${l}</button>`).join('')}</div>
  <p class="small mute">Advisors show direction only and who backs each option. Exact numbers make choices easier and less interesting.</p>
  <p style="margin:14px 0 6px"><b>Decision Guardrails</b></p><div class="row"><button data-guardrails="1" class="${pref.guardrails ? 'pri' : ''}">ON (Warn &amp; confirm)</button><button data-guardrails="0" class="${!pref.guardrails ? 'pri' : ''}">OFF (One-tap)</button></div>
  <p class="small mute">Highlights options that risk low Stability, an underpowered Extractor grid, or rising Decadence, requiring a second tap to confirm.</p>
  <p style="margin:14px 0 6px"><b>Ambient Space Audio</b></p><div class="row"><button data-a="audio" class="${audio.isEnabled() ? 'pri' : ''}">${audio.isEnabled() ? 'Audio: ON' : 'Audio: OFF'}</button></div>
  <p class="small mute">Soft synthesized ambient pad and subtle audio cues for trades, builds, and ascensions.</p>
  <p style="margin:14px 0 6px"><b>Beta dispatch cooldown</b> <span class="tag beta">BETA</span></p><div class="row"><button data-bypass="0" class="${!pref.bypass ? 'pri' : ''}">30m–1h 30m cooldown (Normal)</button><button data-bypass="1" class="${pref.bypass ? 'pri' : ''}">Bypass (Beta testing)</button></div>
  <p class="small mute">Normally you store up to ${dispatchMax(n.tier)} dispatches at ${TIERS[n.tier - 1].name} (5 in Type I, 10 in Type II, 15 in Type III; 1 every 30 minutes to 1h 30m). Enable Bypass while beta testing to play dispatches without waiting.</p>
  <div class="row" style="margin-top:12px"><button class="ghost" data-a="codex">Codex</button><a class="btn-ghost" href="guide.html">Field Manual</a><button class="ghost" data-a="title">Title screen</button><button data-a="reset" class="${S.confirmReset ? 'pri' : ''}">${S.confirmReset ? 'Tap again to abandon this civilization' : 'Start a new civilization'}</button></div></section></div>`;
}
function vHow() {
  return `<section class="card"><h2>How to play</h2>
  <p>Each turn a dispatch arrives (every 30 minutes to 1h 30m, storing up to 5 dispatches in Type I, 10 in Type II, and 15 in Type III) with three or four options. Your choice changes six stats and your Ascension Points, can move a commodity's price, and may trigger a follow-up. Stats near 0 or 100 resist change, and Stability settles toward a level set by your Economy and how balanced your freedoms are.</p>
  <p>Lumen Income fills your treasury, Extractors harvest raw commodities, and Metallurgy &amp; Industrial Plants refine raw materials into high-value manufactured products (Cryo-Superconductors, Phase-Locked Cores, Antimatter Drives, and Astral Meta-Alloys) to sell on the Lattice market or fuel advanced works. To climb to the next Type you need Ascension Points, two working projects from your current stage, and the Ascension Rite. The Third Ascension needs ${fmt(ASCENSION_AT)} AP and two Type III projects.</p>
  <p>Rivals start raiding after turn ${PROTECT_TURNS}. Build a Naval Yard to raise Raiders, Lancers and Dreadnoughts: Raiders beat Dreadnoughts, Lancers beat Raiders, Dreadnoughts beat Lancers. Raid rivals for Lumen, blockade them to stop their raids and lift their commodity's price, or besiege them for a share of their production.</p></section>`;
}

/* ---------- events ---------- */
document.addEventListener('click', async e => {
  if (e.target?.id === 'entity-backdrop') { S.entity = null; renderEntityBubble(); return; }
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  audio.unlockIfEnabled();
  const n = S.nation, ds = b.dataset;
  if (ds.entName) {
    S.entity = { kind: ds.entKind || 'person', name: ds.entName, id: ds.entId || '', role: ds.entRole || '', org: ds.entOrg || '', place: ds.entPlace || '' };
    renderEntityBubble();
    return;
  }
  if (ds.a === 'close-entity') { S.entity = null; renderEntityBubble(); return; }
  if (ds.tab) {
    S.tab = ds.tab; S.confirmReset = false; S.confirmSeed = false; S.confirmGuard = null; S.entity = null;
    if (ds.tab === 'market') C.getMarket().then(m => { S.market = m; if (S.view === 'game' && S.tab === 'market') render(); }).catch(() => {});
    render(); scrollTo(0, 0); return;
  }
  if (ds.opt) return choose(+ds.opt);
  if (ds.doc) { S.draftName = $('nname')?.value || S.draftName; S.pickDoc = ds.doc; render(); return; }
  if (ds.startch) { S.draftName = $('nname')?.value || S.draftName; S.startChallenge = ds.startch; render(); return; }
  if (ds.world) { S.world = ds.world; render(); return; }
  if (ds.comm) {
    S.comm = ds.comm;
    const f = E.fee(n), maxB = maxAffordableQty(n, S.comm), hQ = n.hold[S.comm]?.q || 0;
    const canB = !E.canTrade(n, S.comm, S.qty, quote(S.market, S.comm, S.qty, f));
    const canS = !E.canTrade(n, S.comm, -S.qty, quote(S.market, S.comm, -S.qty, f));
    if (!canB && !canS) S.qty = maxB > 0 ? Math.min(S.qty, maxB) : (hQ > 0 ? Math.min(S.qty, hQ) : 1);
    render(); return;
  }
  if (ds.qset) { S.qty = Math.max(1, +ds.qset); render(); return; }
  if (ds.q) { S.qty = Math.max(1, (+S.qty || 0) + +ds.q); render(); return; }
  if (ds.qmax) {
    const held = n.hold[S.comm]?.q || 0;
    if (ds.qmax === 'sell') S.qty = Math.max(1, held);
    else if (ds.qmax === 'buy') S.qty = Math.max(1, maxAffordableQty(n, S.comm));
    else S.qty = held > 0 ? held : Math.max(1, maxAffordableQty(n, S.comm));
    render(); return;
  }
  if (ds.trade) return doTrade(ds.trade);
  if (ds.hints) { pref.hints = ds.hints; render(); return; }
  if (ds.guardrails !== undefined) { pref.guardrails = ds.guardrails === '1'; S.confirmGuard = null; render(); toast(pref.guardrails ? 'Decision guardrails enabled.' : 'Decision guardrails disabled.'); return; }
  if (ds.bypass !== undefined) { pref.bypass = ds.bypass === '1'; render(); toast(pref.bypass ? 'Beta dispatch bypass enabled.' : 'Variable 30m–1h 30m dispatch cooldown enabled.'); return; }
  if (ds.boon) { S.seedBoon = ds.boon; S.confirmSeed = false; render(); return; }
  if (ds.nextch) { S.nextChallenge = ds.nextch; S.confirmSeed = false; render(); return; }
  const act = async (err, ok, cue = 'click') => { if (err) toast(err); else { audio.cue(cue); await persist(); if (ok) toast(ok); } render(); };
  if (ds.crisis !== undefined) return act(E.resolveCrisis(n, +ds.crisis), 'Long Dawn Crisis resolved', 'crisis');
  if (ds.summit !== undefined) {
    const info = {}, err = E.resolveSummit(n, +ds.summit, info);
    if (!err && info.shock) S.market = await C.marketShock(info.shock.id, info.shock.pct, info.shock.text);
    return act(err, 'Accord Summit concluded', 'click');
  }
  if (ds.fund) return act(E.fundAP(n, +ds.fund), `+${ds.fund} Ascension Points`, 'click');
  if (ds.build) return act(E.build(n, ds.build), 'Construction begins', 'build');
  if (ds.site) return act(E.buildSite(n, ds.site), `${EXTRACTORS[ds.site].name} opened`, 'build');
  if (ds.up) return act(E.upgradeSite(n, +ds.up), 'Upgraded', 'build');
  if (ds.plantUp) return act(E.buildPlant(n, ds.plantUp), `${PLANTS[ds.plantUp].name} ready`, 'build');
  if (ds.mfg) {
    const info = {}, err = E.manufacture(n, ds.mfg, +ds.batch, false, info);
    return act(err, err ? '' : `Manufactured ${info.produced} ${CN[ds.mfg].short}${info.bonus ? ` (+${info.bonus} bonus)` : ''}`, 'build');
  }
  if (ds.plantAuto) return act(E.toggleAutoPlant(n, ds.plantAuto), n.plants[ds.plantAuto]?.auto ? 'Auto-run enabled' : 'Auto-run disabled', 'click');
  if (ds.mail) { const m = n.mail.find(x => x.id === +ds.mail); if (m) { m.read = true; S.openMail = S.openMail === m.id ? null : m.id; S.tab = 'comms'; persist(); render(); } return; }
  if (ds.repair) return act(E.repair(n, ds.repair), 'Repaired', 'build');
  if (ds.ship) return act(E.buyShips(n, ds.ship, +ds.n), `Commissioned ${ds.n} ${SHIPS[ds.ship].name}${+ds.n > 1 ? 's' : ''}`, 'build');
  if (ds.target) { S.target = ds.target; S.send = { ...n.fleet }; render(); $('plan')?.scrollIntoView({ block: 'start' }); return; }
  if (ds.mission) { S.mission = ds.mission; render(); $('plan')?.scrollIntoView({ block: 'start' }); return; }
  if (ds.pact) return act(E.signPact(n, ds.pact), '10-turn non-aggression pact signed', 'click');
  if (ds.federate) return act(E.federate(n, ds.federate), 'Faction joined your Galactic Accord (+25 AP)', 'ascend');
  if (ds.subjugate) return act(E.subjugate(n, ds.subjugate), 'Faction swore tributary fealty (+15 AP)', 'click');
  const a = ds.a;
  if (a === 'audio') { const on = audio.toggle(); if (on) audio.cue('click'); toast(on ? 'Ambient space audio enabled.' : 'Audio muted.'); render(); return; }
  if (a === 'dismisssummary') { S.auditHideTurn = n.turn; render(); return; }
  if (a === 'quicksell') return doQuickSell();
  if (a === 'protectrite') { const on = E.toggleProtectRite(n); return act('', on ? 'Rite stockpile lock enabled' : 'Rite stockpile lock disabled', 'click'); }
  if (a === 'launch') { const err = E.launch(n, S.target, S.mission, S.send); if (!err) S.target = null; return act(err, 'Fleet launched', 'click'); }
  if (a === 'all') { S.send = { ...n.fleet }; render(); $('plan')?.scrollIntoView({ block: 'start' }); }
  if (a === 'cancelplan') { S.target = null; render(); }
  if (a === 'readall') { n.mail.forEach(m => m.read = true); persist(); render(); }
  if (a === 'continue') { S.view = 'game'; S.tab = 'council'; render(); scrollTo(0, 0); }
  if (a === 'new') { S.entity = null; S.view = 'lore'; render(); scrollTo(0, 0); }
  if (a === 'codex') { S.entity = null; S.codexFrom = S.view === 'game' ? 'game' : 'title'; S.view = 'codex'; render(); scrollTo(0, 0); }
  if (a === 'title') { S.entity = null; S.view = 'title'; S.confirmReset = false; S.confirmSeed = false; S.confirmGuard = null; render(); scrollTo(0, 0); }
  if (a === 'todoctrine') { S.view = 'doctrine'; render(); scrollTo(0, 0); }
  if (a === 'next') { S.entity = null; n.showLast = false; S.confirmGuard = null; persist(); render(); scrollTo(0, 0); }
  if (a === 'found') {
    const leg = S.pendingLegacy || C.loadLegacy();
    const pickCh = S.startChallenge ?? leg.nextChallenge ?? 'none';
    S.nation = E.newNation(S.draftName, S.pickDoc, S.world, S.answers, S.data, Math.random, leg, pickCh);
    S.pendingLegacy = null; S.startChallenge = null; S.confirmGuard = null; S.entity = null;
    C.saveLegacy(S.nation.legacy);
    E.log(S.nation, `${S.draftName} signs the Accord of Embers under ${DOCTRINES[S.pickDoc].name}, from a ${HOMEWORLDS[S.world].name}.`, 'event');
    S.nation.issue = E.drawIssue(S.nation, S.data, S.market); M.welcome(S.nation, S.market);
    audio.cue('ascend');
    await persist(); S.view = 'game'; S.tab = 'council'; render(); scrollTo(0, 0);
  }
  if (a === 'seed') {
    if (!S.confirmSeed) { S.confirmSeed = true; render(); return; }
    const leg = E.buildLegacyPayload(n, S.seedBoon, S.nextChallenge);
    C.saveLegacy(leg);
    S.pendingLegacy = leg;
    S.startChallenge = leg.nextChallenge || 'none';
    S.confirmSeed = false; S.entity = null;
    await C.deleteNation().catch(() => {});
    if (!C.isShared()) C.resetLocalMarket();
    S.nation = null;
    S.market = await C.getMarket();
    S.view = 'lore';
    audio.cue('ascend');
    toast(`Seed Expedition launched into Cycle ${leg.cycles + 1}!`);
    render(); scrollTo(0, 0);
  }
  if (a === 'signin') { try { await C.signIn(); } catch (err) { toast(err.message || 'Sign-in failed.'); } }
  if (a === 'signout') { S.entity = null; await C.signOut(); C.watchMarket(null); S.nation = adopt(C.localNation()); S.market = await C.getMarket(); S.view = 'title'; render(); }
  if (a === 'reset') { if (!S.confirmReset) { S.confirmReset = true; render(); return; } S.entity = null; await C.deleteNation().catch(() => {}); if (!C.isShared()) C.resetLocalMarket(); S.nation = null; S.market = await C.getMarket(); S.confirmReset = false; S.view = 'lore'; render(); }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'f1') return; e.preventDefault();
  S.draftName = $('nname').value.trim(); if (!S.draftName) return;
  S.view = 'founding'; S.world = Object.keys(HOMEWORLDS).find(k => HOMEWORLDS[k].prod === DOCTRINES[S.pickDoc].commodity) || 'gasmoon'; render(); scrollTo(0, 0);
});
document.addEventListener('change', e => { const m = e.target.name?.match(/^fq(\d)$/); if (m) S.answers[+m[1]] = +e.target.value; });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'qty') {
    S.qty = Math.max(0, parseInt(t.value, 10) || 0);
    const f = E.fee(S.nation), q = quote(S.market, S.comm, S.qty, f), qs = quote(S.market, S.comm, -S.qty, f);
    const [buy, sell] = document.querySelectorAll('[data-trade]');
    const buyErr = !S.qty || !!E.canTrade(S.nation, S.comm, S.qty, q);
    const sellErr = !S.qty || !!E.canTrade(S.nation, S.comm, -S.qty, qs);
    buy.textContent = `Buy · ${fmt(q.cost)} Lm`; sell.textContent = `Sell · ${fmt(-qs.cost)} Lm`;
    buy.classList.toggle('is-disabled', buyErr); buy.setAttribute('aria-disabled', String(buyErr));
    sell.classList.toggle('is-disabled', sellErr); sell.setAttribute('aria-disabled', String(sellErr));
    const st = $('trade-status'), note = tradeBlockNote(S.nation, S.comm, S.qty, f);
    if (st) { st.textContent = note; st.style.display = note ? 'block' : 'none'; }
    const avg = $('trade-avg');
    if (avg) avg.textContent = `Average fill: buy ${fmt(q.avg, 2)}, sell ${fmt(qs.avg, 2)} · Net after ${(f * 100).toFixed(1)}% fee: buy ${fmt(q.cost / Math.max(1, S.qty), 2)}/u, sell ${fmt(-qs.cost / Math.max(1, S.qty), 2)}/u.`;
  }
  const s = t.id?.match(/^send-(\w+)$/);
  if (s) {
    S.send[s[1]] = +t.value; t.nextElementSibling.textContent = t.value;
    const rv = S.nation.rivals.find(r => r.id === S.target), err = E.canLaunch(S.nation, rv, S.mission, S.send);
    const btn = document.querySelector('[data-a=launch]'); if (btn) btn.disabled = !!err; const pe = $('planerr'); if (pe) pe.textContent = err;
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && S.entity) { S.entity = null; renderEntityBubble(); return; }
  if (S.entity) return;
  if (S.view !== 'game' || S.tab !== 'council' || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const n = S.nation;
  if (!n || n.showLast || (!pref.bypass && E.nextDispatchIn(n) > 0 && n.dispatches <= 0)) return;
  const j = 'abcd1234'.indexOf(e.key.toLowerCase()); if (j < 0) return;
  const i = n.issue && S.data.byId.get(n.issue.id); if (i && i.o[j % 4]) choose(j % 4);
});
setInterval(() => {
  if (S.view !== 'game' || S.tab !== 'council' || !S.nation || pref.bypass || S.nation.showLast) return;
  const el = $('cd-timer');
  if (!el) return;
  const prev = S.nation.dispatches;
  const left = E.nextDispatchIn(S.nation);
  if (S.nation.dispatches !== prev || (left <= 0 && S.nation.dispatches > 0)) render();
  else el.textContent = fmtDur(left);
}, 1000);
const ro = new ResizeObserver(() => { if (S.view === 'game' && S.tab === 'market') drawChart(); });
ro.observe(document.body);

document.addEventListener('selectstart', e => {
  if (!/INPUT|TEXTAREA/.test(e.target?.tagName)) e.preventDefault();
});

boot();
