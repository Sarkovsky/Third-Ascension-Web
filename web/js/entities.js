// Entity registry, rich-text linkifier, and contextual dossier builder for
// nations, places, Council offices, factions, and named personas.

import { COMMODITIES, DOCTRINES, HOMEWORLDS, TIERS, PROJECTS } from './content.js';
import { count, fleetLine } from './combat.js';
import * as E from './engine.js';
import * as M from './comms.js';

const CN = Object.fromEntries(COMMODITIES.map(c => [c.id, c]));

export const PORTRAITS = {
  diplomat: 'assets/entities/diplomat.jpg',
  engineer: 'assets/entities/engineer.jpg',
  operative: 'assets/entities/operative.jpg',
  commander: 'assets/entities/commander.jpg',
  faction: 'assets/entities/faction.jpg',
  sector: 'assets/entities/sector.jpg',
};

export const FIRST_NAMES = [
  'Maren', 'Taveth', 'Ilsa', 'Corin', 'Odalys', 'Brannoch', 'Yuki', 'Idris', 'Sefa', 'Joren',
  'Lyra', 'Kaito', 'Amara', 'Dov', 'Nessa', 'Rook', 'Imani', 'Tomas', 'Vesper', 'Anselm',
];
export const LAST_NAMES = [
  'Okoye', 'Tal', 'Voss', 'Reyes', 'Halden', 'Ruun', 'Castellan', 'Imura', 'Brandt', 'Adeyemi',
  'Quill', 'Navarro', 'Strand', 'Oyelaran', 'Mbeki', 'Sorrel', 'Kovac',
];

const FIRST_RE = FIRST_NAMES.join('|');
const LAST_RE = LAST_NAMES.join('|');
const PERSON_RE = new RegExp(`\\b(${FIRST_RE})\\s+(${LAST_RE})\\b`, 'g');
const PLACE_RE = /\b[Tt]he\s+(?:world of [A-Z][a-z]+|[A-Z][a-z]+\s+(?:system|Reach))\b/g;
const RIVAL_RE = /\b[Tt]he\s+[A-Z][a-z]+\s+(?:Concord|Dominion|League|Combine|Protectorate|Syndicate)\b/g;
const FACTION_RE = /\b[Tt]he\s+(?:Ember|Lattice|Aurora|Iron|Meridian|Cinder|Halcyon|Vanguard|Orbital|Deepgate|Sable|Zenith|Harbor|Beacon)\s+(?:Guild|Syndicate|Union|Cartel|Assembly|Fellowship|Consortium)\b|\b(?:[Tt]he\s+)?Church of the Second Dawn\b|\b(?:[Tt]he\s+)?Nostalgia League\b|\b(?:[Tt]he\s+)?Ascension Council\b|\b(?:[Tt]he\s+)?Ministry of Gates\b/g;

export const OFFICES = {
  Treasurer: {
    kind: 'office',
    name: 'Treasurer',
    title: 'Ministry of Treasury & Exchange',
    portrait: 'diplomat',
    summary: 'Custodian of the Lumen reserve, trade tariffs, and industrial budgets. Prioritizes Economy and Lumen Income over short-term spending.',
    advisorKey: 'treasurer',
    focus: 'Economy & Lumen Income',
  },
  Speaker: {
    kind: 'office',
    name: 'Speaker',
    title: 'Speaker of the Assembly',
    portrait: 'diplomat',
    summary: 'Presides over civic debates, press charters, and constitutional limits. Guards Civil Freedom, Political Freedom, and public trust.',
    advisorKey: 'speaker',
    focus: 'Civil & Political Freedom',
  },
  Marshal: {
    kind: 'office',
    name: 'Marshal',
    title: 'Marshal of Defence & Grid',
    portrait: 'commander',
    summary: 'Commands the Home Guard, gate patrols, and strategic energy readiness. Weighs Stability and Energy Output first.',
    advisorKey: 'marshal',
    focus: 'Stability & Energy Output',
  },
  'Fleet Marshal': {
    kind: 'office',
    name: 'Fleet Marshal',
    title: 'Admiralty & Gate Defence',
    portrait: 'commander',
    summary: 'Monitors hostile squadrons, Helium-3 fuel lines, and Raid Vault readiness across neighboring sectors.',
    advisorKey: 'marshal',
    focus: 'Fleet Readiness & Defence',
  },
  'Office of Intelligence': {
    kind: 'office',
    name: 'Office of Intelligence',
    title: 'Counterintelligence & Signal Bureau',
    portrait: 'operative',
    summary: 'Intercepts whispers before Council dispatches surface, tracks spy rings, and alerts you when treaties lapse.',
    focus: 'Early Warnings & Espionage',
  },
  'Lattice Exchange desk': {
    kind: 'office',
    name: 'Lattice Exchange desk',
    title: 'Commodity Clearinghouse',
    portrait: 'diplomat',
    summary: 'Tracks spot price swings, slippage, and Buy/Sell extremes across all four raw commodities and four manufactured products.',
    focus: 'Market Pricing & Liquidity',
  },
  'Lattice Wire': {
    kind: 'office',
    name: 'Lattice Wire',
    title: 'Inter-Sector Press & Freight Telemetry',
    portrait: 'operative',
    summary: 'Relays public news, industrial shortages, and export shifts from rival sectors.',
    focus: 'Sector News & Trade Signals',
  },
  'Civic Observatory': {
    kind: 'office',
    name: 'Civic Observatory',
    title: 'Public Cohesion & Institutional Watch',
    portrait: 'operative',
    summary: 'Measures Civic Trust and institutional fatigue as your civilization grows into Stellar and Galactic scale.',
    focus: 'Civic Trust & Institutional Health',
  },
  'The Accord of Embers': {
    kind: 'faction',
    name: 'The Accord of Embers',
    title: 'Founding Inter-Polity Charter',
    portrait: 'faction',
    summary: 'The post-scarcity survival compact binding remaining civilizations around shared star-gates and the climb to Third Ascension.',
    focus: 'Ladder Milestones & Accord Compact',
  },
  'Accord Secretariat': {
    kind: 'faction',
    name: 'Accord Secretariat',
    title: 'Joint Federation Council',
    portrait: 'diplomat',
    summary: 'Coordinates joint megaproject corridors, research consortia, and trade fairs among federated Accord partners.',
    focus: 'Federated Summits & Cooperation',
  },
  'Chronicle Desk': {
    kind: 'office',
    name: 'Chronicle Desk',
    title: 'Hall of Ages Registry',
    portrait: 'diplomat',
    summary: 'Archives Cycle Focus challenges, ascension records, and Legacy Boons across Seed Expeditions.',
    focus: 'Cycle History & Focuses',
  },
  'Ascension Council': {
    kind: 'faction',
    name: 'Ascension Council',
    title: 'Supranational Energy Directorate',
    portrait: 'faction',
    summary: 'Brokers multi-sector energy tributes, Type III relay standards, and cross-border megaproject financing.',
    focus: 'Type II–III Energy Governance',
  },
  'Ministry of Gates': {
    kind: 'faction',
    name: 'Ministry of Gates',
    title: 'Transit & Customs Bureaucracy',
    portrait: 'diplomat',
    summary: 'Administers gate clearance stamps, convoy manifests, and clerical staffing across relay hubs.',
    focus: 'Gate Administration & Trade Flow',
  },
  'Church of the Second Dawn': {
    kind: 'faction',
    name: 'Church of the Second Dawn',
    title: 'Ascensionist Spiritual Movement',
    portrait: 'faction',
    summary: 'Preaches that the Long Dark is a moral crucible and only disciplined peoples will cross the Third Ascension.',
    focus: 'Public Morale & Cultural Cohesion',
  },
  'Nostalgia League': {
    kind: 'faction',
    name: 'Nostalgia League',
    title: 'Traditionalist Restoration Bloc',
    portrait: 'faction',
    summary: 'Opposes rapid cultural or technological experimentation, urging a return to familiar ancestral order.',
    focus: 'Social Tradition vs. Experimentation',
  },
};

const ROLE_RULES = [
  { re: /grid engineer|Plant director|metallurgist|Chief metallurgist|architect|Dr\.|astronomer|Geneticists/i, portrait: 'engineer' },
  { re: /Reporter|Journalist|whistleblower|Investigator|counterintelligence|customs captain|system called/i, portrait: 'operative' },
  { re: /Admiral|Captain|Dock warden|Junction warden|Convoy master|Guild master/i, portrait: 'commander' },
  { re: /steward|envoy|auditor|minister|chair|founder|financier|Union chief|Elder|sculptor|prosecutor|organizer|leader|representative|speaker of/i, portrait: 'diplomat' },
];

const ROLE_PATTERNS = [
  { re: /(grid engineer|Plant director|Junction warden|customs captain|Convoy master|whistleblower|gates minister|head of gate security|Reporter|Dr\.|Admiral|Investigator|Captain|land agent|Elder|sculptor|Union chief|Chief metallurgist|Metallurgist|Dock warden|Logistics chief|Trade envoy|Financier|Steward|revenue minister|coalition architect|Special prosecutor|Civic organizer|Guild master|head of counterintelligence)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/i, swap: true },
  { re: /([A-Z][a-z]+\s+[A-Z][a-z]+),?\s+(?:its\s+|their\s+|the\s+|a\s+)?(chair|envoy|chief auditor|speaker of the miners' alliance|proposed exchange's founder|lead astronomer|head of the academy|chief architect|chief archivist|whistleblower|gates minister|head of gate security|head of counterintelligence|land agent|sculptor)/i, swap: false },
];

function capWords(s) {
  return String(s || '').trim().replace(/^./, c => c.toUpperCase());
}

export function inferPersonRole(name, text = '', issue = null) {
  for (const pat of ROLE_PATTERNS) {
    const m = text.match(pat.re);
    if (m) {
      const matchedName = pat.swap ? m[2] : m[1];
      const matchedRole = pat.swap ? m[1] : m[2];
      if (matchedName.toLowerCase() === name.toLowerCase()) {
        const clean = matchedRole === 'Dr.' ? 'Lead Researcher'
          : matchedRole === 'chair' ? 'Syndicate Chair'
          : matchedRole === 'envoy' ? 'Diplomatic Envoy'
          : matchedRole === 'speaker of the miners\' alliance' ? 'Miners\' Alliance Speaker'
          : matchedRole === 'proposed exchange\'s founder' ? 'Exchange Founder'
          : capWords(matchedRole);
        const rule = ROLE_RULES.find(r => r.re.test(matchedRole));
        return { role: clean, portrait: rule ? rule.portrait : 'diplomat' };
      }
    }
  }
  if (new RegExp(`system called\\s+${name}`, 'i').test(text)) {
    return { role: 'Autonomous Grid AI', portrait: 'operative' };
  }
  if (new RegExp(`Geneticists led by\\s+${name}`, 'i').test(text)) {
    return { role: 'Lead Geneticist', portrait: 'engineer' };
  }
  if (new RegExp(`Architects led by\\s+${name}`, 'i').test(text)) {
    return { role: 'Lead Megastructure Architect', portrait: 'engineer' };
  }
  if (new RegExp(`Engineers led by\\s+${name}`, 'i').test(text)) {
    return { role: 'Lead Foundry Engineer', portrait: 'engineer' };
  }
  if (new RegExp(`blocs led by\\s+${name}`, 'i').test(text)) {
    return { role: 'Factional Bloc Leader', portrait: 'diplomat' };
  }
  if (new RegExp(`contractors hired by\\s+${name}`, 'i').test(text)) {
    return { role: 'Mercenary Defence Contractor', portrait: 'commander' };
  }
  if (new RegExp(`led by\\s+${name}`, 'i').test(text)) {
    if (/refugees/i.test(text)) return { role: 'Refugee Convoy Leader', portrait: 'diplomat' };
    if (/Second Dawn|movement/i.test(text)) return { role: 'Second Dawn Preacher', portrait: 'diplomat' };
    if (/plaza|protest/i.test(text)) return { role: 'Civic Protest Leader', portrait: 'operative' };
    return { role: 'Faction Leader', portrait: 'diplomat' };
  }
  if (issue?.c === 'Energy' || issue?.c === 'Science' || issue?.c === 'Metallurgy') return { role: `${issue.c} Specialist`, portrait: 'engineer' };
  if (issue?.c === 'Military' || issue?.c === 'Security') return { role: `${issue.c} Officer`, portrait: 'commander' };
  if (issue?.c === 'Civil Liberties') return { role: 'Civic Figure', portrait: 'operative' };
  return { role: `${issue?.c || 'Sector'} Representative`, portrait: 'diplomat' };
}

export function extractEntitiesFromText(text, issue = null) {
  const out = [];
  const seen = new Set();
  const add = (kind, name, extra = {}) => {
    const k = `${kind}:${name.toLowerCase()}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ kind, name, ...extra });
  };
  const places = [...(text.match(PLACE_RE) || [])].map(s => s.replace(/^The\s+/, 'the '));
  const factions = [
    ...(text.match(RIVAL_RE) || []),
    ...(text.match(FACTION_RE) || []),
  ].map(s => s.replace(/^The\s+/, 'the ').replace(/^the (Church|Nostalgia|Ascension|Ministry)/, '$1'));
  const primaryPlace = places[0] || '';
  const primaryOrg = factions[0] || '';

  for (const m of text.matchAll(PERSON_RE)) {
    const name = `${m[1]} ${m[2]}`;
    const meta = inferPersonRole(name, text, issue);
    add('person', name, { role: meta.role, portrait: meta.portrait, place: primaryPlace, org: primaryOrg });
  }
  for (const f of factions) {
    add('faction', f, { place: primaryPlace });
  }
  for (const p of places) {
    add('place', p, {});
  }
  return out;
}

export function entityKey(kind, name) {
  return `${kind}:${String(name || '').trim().toLowerCase().replace(/^the\s+/, '')}`;
}

// Safely linkify known entities inside arbitrary game prose without nested interactive elements.
export function linkify(text, n, issue = null, esc = s => String(s ?? '')) {
  const src = String(text ?? '');
  if (!src) return '';
  const issueText = issue ? `${issue.ti} ${issue.p}` : src;
  const placeMatches = issueText.match(PLACE_RE) || [];
  const factionMatches = [...(issueText.match(RIVAL_RE) || []), ...(issueText.match(FACTION_RE) || [])];
  const defPlace = placeMatches[0] ? placeMatches[0].replace(/^The\s+/, 'the ') : '';
  const defOrg = factionMatches[0] ? factionMatches[0].replace(/^The\s+/, 'the ').replace(/^the (Church|Nostalgia|Ascension|Ministry)/, '$1') : '';

  const terms = new Map();
  const addTerm = (label, meta) => {
    if (!label) return;
    terms.set(label, meta);
  };

  for (const [k, o] of Object.entries(OFFICES)) addTerm(k, { kind: o.kind, name: o.name });
  if (n?.name) addTerm(n.name, { kind: 'nation', name: n.name });
  for (const rv of n?.rivals || []) addTerm(rv.name, { kind: 'rival', name: rv.name, id: rv.id });
  for (const hw of Object.values(HOMEWORLDS)) addTerm(hw.name, { kind: 'homeworld', name: hw.name });

  for (const m of src.matchAll(PERSON_RE)) {
    const full = `${m[1]} ${m[2]}`;
    const inferred = inferPersonRole(full, issueText, issue);
    addTerm(full, { kind: 'person', name: full, role: inferred.role, org: defOrg, place: defPlace });
  }
  for (const m of src.matchAll(PLACE_RE)) {
    const raw = m[0];
    const norm = raw.replace(/^The\s+/, 'the ');
    addTerm(raw, { kind: 'place', name: norm });
  }
  for (const m of src.matchAll(RIVAL_RE)) {
    const raw = m[0];
    const norm = raw.replace(/^The\s+/, 'the ');
    const liveRv = n?.rivals?.find(rv => rv.name.toLowerCase() === raw.toLowerCase());
    addTerm(raw, liveRv ? { kind: 'rival', name: liveRv.name, id: liveRv.id } : { kind: 'faction', name: norm, place: defPlace });
  }
  for (const m of src.matchAll(FACTION_RE)) {
    const raw = m[0];
    const officeHit = Object.keys(OFFICES).find(ok => raw.toLowerCase().endsWith(ok.toLowerCase()));
    if (officeHit) addTerm(raw, { kind: OFFICES[officeHit].kind, name: officeHit });
    else addTerm(raw, { kind: 'faction', name: raw.replace(/^The\s+/, 'the '), place: defPlace });
  }

  if (!terms.size) return esc(src);
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sorted = [...terms.keys()].sort((a, b) => b.length - a.length);
  const rx = new RegExp(`(?<![A-Za-z0-9])(${sorted.map(escRe).join('|')})(?![A-Za-z0-9])`, 'g');

  let out = '', last = 0;
  for (const m of src.matchAll(rx)) {
    const idx = m.index;
    if (idx < last) continue;
    out += esc(src.slice(last, idx));
    const matched = m[0];
    const meta = terms.get(matched);
    const attrs = [
      `type="button"`,
      `class="ent-link ent-${esc(meta.kind)}"`,
      `data-ent-kind="${esc(meta.kind)}"`,
      `data-ent-name="${esc(meta.name)}"`,
      meta.id ? `data-ent-id="${esc(meta.id)}"` : '',
      meta.role ? `data-ent-role="${esc(meta.role)}"` : '',
      meta.org ? `data-ent-org="${esc(meta.org)}"` : '',
      meta.place ? `data-ent-place="${esc(meta.place)}"` : '',
    ].filter(Boolean).join(' ');
    out += `<button ${attrs}>${esc(matched)}</button>`;
    last = idx + matched.length;
  }
  out += esc(src.slice(last));
  return out;
}

function dispatchStakeNote(n, issue, market) {
  if (!issue) return '';
  const cats = new Set();
  const comms = new Set();
  for (const o of issue.o || []) {
    const { d } = E.effectiveDeltas(n, issue, o);
    if (d.econ) cats.add('Economy');
    if (d.civil || d.polit) cats.add('Freedoms');
    if (d.energy) cats.add('Energy');
    if (d.lumen) cats.add('Lumen Income');
    if (d.stab) cats.add('Stability');
    if (o.c) comms.add(o.c);
  }
  const parts = [`Category: ${issue.c} (${TIERS[issue.t - 1].name}).`];
  if (cats.size) parts.push(`Choices move ${[...cats].join(', ')} and Ascension Points.`);
  if (comms.size) {
    const callTxt = [...comms].map(cname => {
      const c = COMMODITIES.find(x => x.name === cname);
      if (!c || !market) return cname;
      return `${c.short} (${M.advice(market, c.id).call})`;
    }).join(', ');
    parts.push(`Market impact on ${callTxt}.`);
  }
  if (E.inDecadencePhase(n) && issue.c === 'Decadence') {
    parts.push(`Civic Trust is ${Math.round(n.civicTrust)} and Decadence is ${Math.round(n.decadence)} — institutional choices here weigh heavily.`);
  }
  return parts.join(' ');
}

function doctrineAlignmentNote(n, issue, kind, name) {
  const doc = DOCTRINES[n.doctrine];
  if (!doc) return '';
  if (kind === 'office') {
    if (name === 'Treasurer') return `Your Economy is ${Math.round(n.stats.econ)} and Lumen Income is ${Math.round(n.stats.lumen)} (+${E.incomePerTurn(n)} Lm/turn net; Treasury ${Math.round(n.treasury).toLocaleString()} Lm).`;
    if (name === 'Speaker') return `Civil Freedom ${Math.round(n.stats.civil)} · Political Freedom ${Math.round(n.stats.polit)}${E.inDecadencePhase(n) ? ` · Civic Trust ${Math.round(n.civicTrust)}` : ''}.`;
    if (name === 'Marshal' || name === 'Fleet Marshal') return `Stability ${Math.round(n.stats.stab)} · Energy ${Math.round(n.stats.energy)} (Grid ${Math.round(E.efficiency(n) * 100)}%) · Fleet ${count(n.fleet)} ships.`;
  }
  if (issue) {
    const cat = issue.c;
    if (cat === 'Science' && n.doctrine === 'commons') return `Under The Commons, Science dispatches grant +3 bonus AP.`;
    if (cat === 'Colonization' && n.doctrine === 'wayfare') return `Under The Wayfare, Colonization dispatches pay +${40 * n.tier} Lumen bonus.`;
    if (cat === 'Energy' && n.doctrine === 'vigil') return `Under The Vigil, Energy losses hit at half strength.`;
  }
  return `Active Doctrine: ${doc.name} (${doc.axis.join(' · ')}).`;
}

export function buildEntityCard(ref, n, data, market) {
  const kind = ref.kind || 'person';
  const name = ref.name || 'Unknown';
  const issue = n?.issue ? data?.byId?.get(n.issue.id) : null;
  const issueText = issue ? `${issue.ti} ${issue.p}` : '';
  const contacts = n?.contacts || {};
  const rec = contacts[entityKey(kind, name)];

  const card = {
    kind,
    name,
    subtitle: '',
    portrait: PORTRAITS.diplomat,
    portraitLabel: 'Dossier Portrait',
    badge: '',
    badgeCls: '',
    summary: '',
    interconnection: [],
    relevance: '',
    links: [],
  };

  // 1. Council Advisors & Offices
  if (kind === 'office' || (kind === 'faction' && OFFICES[name])) {
    const o = OFFICES[name];
    card.subtitle = o.title;
    card.portrait = PORTRAITS[o.portrait] || PORTRAITS.diplomat;
    card.summary = o.summary;
    card.badge = o.focus;
    card.interconnection.push(doctrineAlignmentNote(n, issue, 'office', name));
    if (o.advisorKey && issue) {
      const adv = E.advise(n, issue).find(a => a.k === o.advisorKey);
      if (adv) {
        const opt = issue.o[adv.pick];
        card.relevance = `In "${issue.ti}", ${o.name} backs Option ${'ABCD'[adv.pick]} ("${opt.x}") because it best advances ${o.focus}.`;
      } else {
        card.relevance = dispatchStakeNote(n, issue, market);
      }
    } else if (name === 'Lattice Exchange desk' && market) {
      const calls = COMMODITIES.map(c => ({ c, a: M.advice(market, c.id) })).filter(x => x.a.call === 'Buy' || x.a.call === 'Sell');
      card.relevance = calls.length
        ? `Live Exchange calls: ${calls.map(x => `${x.a.call} ${x.c.short}`).join(', ')}. Transaction fee: ${(E.fee(n) * 100).toFixed(1)}%.`
        : `Exchange prices are near long-run balance. Current fee: ${(E.fee(n) * 100).toFixed(1)}%.`;
    } else if (issue) {
      card.relevance = dispatchStakeNote(n, issue, market);
    } else {
      card.relevance = `Monitors ${o.focus} across your ${TIERS[n.tier - 1].name} government whenever the Council convenes.`;
    }
    if (rec) card.interconnection.push(`Recorded ${rec.count} interaction${rec.count > 1 ? 's' : ''} (last on turn ${rec.lastTurn}).`);
    return card;
  }

  // 2. Player Nation
  if (kind === 'nation') {
    const doc = DOCTRINES[n.doctrine];
    const hw = HOMEWORLDS[n.world];
    card.subtitle = `${TIERS[n.tier - 1].name} · ${doc.name}`;
    card.portrait = PORTRAITS.faction;
    card.badge = `${Math.round(n.ap).toLocaleString()} AP`;
    card.summary = `Your civilization founded from a ${hw.name}, governed under ${doc.name} (${doc.axis.join(' · ')}).`;
    card.interconnection.push(`Net income ${E.incomePerTurn(n) >= 0 ? '+' : ''}${E.incomePerTurn(n)} Lm/turn · ${n.projects.done.length} completed projects · ${count(n.fleet)} active ships.`);
    card.relevance = issue ? dispatchStakeNote(n, issue, market) : 'Steer dispatches, extractors, metallurgy, and diplomacy toward the Third Ascension.';
    card.links.push({ kind: 'homeworld', name: hw.name });
    return card;
  }

  // 3. Homeworld archetype
  if (kind === 'homeworld') {
    const hw = Object.values(HOMEWORLDS).find(h => h.name.toLowerCase() === name.toLowerCase());
    if (hw) {
      const cm = CN[hw.prod];
      card.subtitle = `Homeworld Archetype · +50% ${cm.short}`;
      card.portrait = PORTRAITS.sector;
      card.badge = n.world && HOMEWORLDS[n.world].name === hw.name ? 'Your Homeworld' : 'Founding World';
      card.badgeCls = n.world && HOMEWORLDS[n.world].name === hw.name ? 'dip-fed' : '';
      card.summary = hw.story;
      card.interconnection.push(`Produces ${cm.name} (+50% extractor bonus). Founding modifier: ${hw.note}.`);
      card.relevance = `Your Extractors run at ${Math.round(E.efficiency(n) * 100)}% grid efficiency (${E.gridPower(n)} power for ${E.siteLevels(n)} site levels).`;
      return card;
    }
  }

  // 4. Live Rivals (from Fleet / Diplomacy / Dossier / Dispatches)
  const liveRival = n?.rivals?.find(rv => rv.id === ref.id || rv.name.toLowerCase() === name.toLowerCase() || rv.name.toLowerCase() === `the ${name.toLowerCase().replace(/^the\s+/, '')}`);
  if (kind === 'rival' || liveRival) {
    const rv = liveRival;
    const pPower = E.power(n), rPower = E.rivalPower(rv);
    const ratio = pPower ? Math.round(rPower / pPower * 100) : 100;
    const doc = DOCTRINES[rv.doctrine];
    const prod = CN[rv.prod];
    const exCall = market ? M.advice(market, rv.prod).call : 'Hold';
    const isFed = rv.status === 'federated', isVas = rv.status === 'vassal', isPact = rv.status === 'pact' && rv.pactUntil > n.turn;
    card.kind = 'rival';
    card.name = rv.name;
    card.subtitle = `Sector Rival · ${doc.name} · Exports ${prod.name}`;
    card.portrait = PORTRAITS.faction;
    card.badge = isFed ? 'Federated Ally' : isVas ? 'Tributary Vassal' : isPact ? `Pact (${rv.pactUntil - n.turn}t)` : `Hostility ${Math.round(rv.hostility)}`;
    card.badgeCls = isFed ? 'dip-fed' : isVas ? 'dip-vas' : isPact ? 'dip-pact' : rv.hostility > 55 ? 'dec-permanent' : '';
    card.summary = `A ${doc.name} polity in your local sector exporting ${prod.name} (Exchange desk: ${exCall}).`;
    card.interconnection.push(`Military comparison: ${rPower.toLocaleString()} power (${ratio}% of yours) · ${fleetLine(rv.fleet)}.`);
    if (isFed) card.interconnection.push('Federated member of your Galactic Accord: grants +2 AP/turn and convenes joint Accord Summits.');
    else if (isVas) card.interconnection.push(`Sworn tributary vassal: pays +${120 * n.tier} Lm and +${2 * n.tier} ${prod.short} every turn.`);
    else if (isPact) card.interconnection.push(`10-turn Non-Aggression Pact active until turn ${rv.pactUntil}.`);
    else if (rv.calmUntil > n.turn) card.interconnection.push(`Under blockade for ${rv.calmUntil - n.turn} more turn(s); exports constrained.`);
    else card.interconnection.push(ratio >= 50 && ratio <= 200 ? 'Within fleet engagement range (50%–200% power).' : 'Outside fleet engagement range (must be 50%–200% of your power).');
    if (rec) card.interconnection.push(`Council history: last crossed paths on turn ${rec.lastTurn} (${rec.lastIssue}).`);
    card.relevance = issue && issueText.toLowerCase().includes(rv.name.slice(4).toLowerCase())
      ? dispatchStakeNote(n, issue, market)
      : `Pact protects trade; in Type III+, Federate at hostility ≤ 35 or Subjugate at 1.35× power.`;
    return card;
  }

  // 5. Places (Worlds / Star Systems / Reaches)
  if (kind === 'place') {
    const clean = name.replace(/^The\s+/, 'the ');
    const h1 = E.sectorName(n, data, 1), h2 = E.sectorName(n, data, 2), h3 = E.sectorName(n, data, 3);
    const homeStage = clean.toLowerCase() === h1.toLowerCase() ? 'Your Type I Homeworld'
      : clean.toLowerCase() === h2.toLowerCase() ? 'Your Type II Star System'
      : clean.toLowerCase() === h3.toLowerCase() ? 'Your Type III Galactic Reach' : '';
    const isReach = /Reach$/i.test(clean), isSys = /system$/i.test(clean);
    card.subtitle = homeStage || (isReach ? 'Galactic Reach · Type III Sector' : isSys ? 'Star System · Type II Sector' : 'Inhabited World · Type I Sector');
    card.portrait = PORTRAITS.sector;
    card.badge = homeStage ? 'Home Territory' : 'Sector Locale';
    card.badgeCls = homeStage ? 'dip-fed' : '';
    card.summary = homeStage
      ? `${capWords(clean)} lies at the heart of your own home sector (${HOMEWORLDS[n.world].name}). Domestic infrastructure and stability here anchor your climb.`
      : `${capWords(clean)} is a neighboring star-gate locale referenced in Council dispatches and relay traffic.`;
    card.interconnection.push(
      homeStage
        ? `Running ${n.sites.length} extractor site(s) at ${Math.round(E.efficiency(n) * 100)}% power efficiency.`
        : `Connected via the Lattice relay network to your ${TIERS[n.tier - 1].name} domain.`
    );
    if (rec) card.interconnection.push(`Logged ${rec.count} dispatch${rec.count > 1 ? 'es' : ''} here (most recently turn ${rec.lastTurn}: "${rec.lastIssue}").`);
    card.relevance = issue && issueText.toLowerCase().includes(clean.toLowerCase())
      ? dispatchStakeNote(n, issue, market)
      : `Inspect sector status in Nation → Stellar Dossier.`;
    return card;
  }

  // 6. Storyline Factions & Syndicates
  if (kind === 'faction') {
    const isGuild = /Guild|Syndicate|Union|Cartel|Assembly|Fellowship|Consortium/i.test(name);
    const isPolity = /Concord|Dominion|League|Combine|Protectorate/i.test(name);
    card.subtitle = isGuild ? 'Commercial Guild & Syndicate' : isPolity ? 'Neighboring Star Polity' : 'Sector Faction';
    card.portrait = PORTRAITS.faction;
    card.badge = rec ? `Seen ${rec.count}×` : 'First Contact';
    card.summary = isGuild
      ? `${capWords(name)} is an organized commercial and industrial bloc lobbying for charters, patents, or extraction rights.`
      : `${capWords(name)} is a neighboring gate polity whose trade tolls, envoys, or security disputes intersect your borders.`;
    card.interconnection.push(
      rec
        ? `Interacted ${rec.count} time${rec.count > 1 ? 's' : ''} (first turn ${rec.firstTurn}, last turn ${rec.lastTurn}: "${rec.lastChoice}").`
        : 'No prior formal resolutions logged with this group yet in your current Cycle.'
    );
    card.interconnection.push(doctrineAlignmentNote(n, issue, 'faction', name));
    const placeLink = ref.place || rec?.place;
    if (placeLink) card.links.push({ kind: 'place', name: placeLink });
    card.relevance = issue && issueText.toLowerCase().includes(name.replace(/^the\s+/i, '').toLowerCase())
      ? dispatchStakeNote(n, issue, market)
      : 'Their stance shifts markets, tariffs, or civil trust when they appear before your Council.';
    return card;
  }

  // 7. Named Personas & Personalities
  const inferred = inferPersonRole(name, issueText, issue);
  const role = ref.role || rec?.role || inferred.role;
  const org = ref.org || rec?.org || '';
  const place = ref.place || rec?.place || '';
  card.subtitle = `Persona · ${role}`;
  card.portrait = PORTRAITS[inferred.portrait] || PORTRAITS.diplomat;
  card.badge = rec ? `Met ${rec.count}×` : 'New Contact';
  card.summary = `${name} serves as ${role}${place ? ` operating around ${place}` : ''}${org ? ` in connection with ${org}` : ''}.`;
  card.interconnection.push(
    rec
      ? `Previous contact on turn ${rec.lastTurn} ("${rec.lastIssue}") — you chose: "${rec.lastChoice}".`
      : 'First time this figure has addressed your Council directly in this Cycle.'
  );
  card.interconnection.push(doctrineAlignmentNote(n, issue, 'person', name));
  if (org) card.links.push({ kind: n?.rivals?.some(r => r.name.toLowerCase() === org.toLowerCase()) ? 'rival' : 'faction', name: org });
  if (place) card.links.push({ kind: 'place', name: place });
  card.relevance = issue && issueText.includes(name)
    ? dispatchStakeNote(n, issue, market)
    : (rec ? `Last encountered during "${rec.lastIssue}".` : 'Weigh their testimony against your Council advisors before deciding.');
  return card;
}
