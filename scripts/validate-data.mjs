// Validates all JSON data files against the schemas and cross-file links.
// Usage: node scripts/validate-data.mjs

import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DATA = join(ROOT, 'data');
const errors = [];
const warnings = [];
const addError = (msg) => errors.push(msg);
const addWarn = (msg) => warnings.push(msg);

async function readJson(rel) {
  const p = join(DATA, rel);
  try {
    return JSON.parse(await readFile(p, 'utf8'));
  } catch (err) {
    addError(`${rel}: ${err.message}`);
    return null;
  }
}

const OCC_ROLES = ['family_counselling', 'couples_counselling', 'individual_counselling', 'art_based', 'rehabilitation', 'service_guidance', 'school_counselling'];
const BODY_VALUES = ['orb', 'pear', 'bean', 'tall', 'blob', 'diamond'];
const LIMB_VALUES = ['stubby', 'long', 'tentacle', 'insect', 'fin', 'wing'];
const EYE_BASE = ['button', 'stalk', 'cluster', 'lantern', 'visor', 'wide', 'sleepy'];
const MOUTH_VALUES = ['soft', 'grin', 'beak', 'mandibles', 'tendrils', 'tiny', 'fang', 'laugh'];
const PATTERN_BASE = ['none', 'spots', 'stripes', 'stars', 'scales', 'checker', 'waves', 'hearts', 'diamonds'];
const CLOTHES_BASE = [null, 'scarf', 'cardigan', 'raincoat', 'lab_coat', 'party_cape', 'poncho', 'tunic', 'apron', 'parka', 'vest'];
const ACCESSORY_BASE = [null, 'round_glasses', 'star_halo', 'ear_flower', 'satchel', 'antenna_headband', 'monocle', 'beret', 'backpack'];
const HULL_VALUES = ['saucer', 'capsule', 'cruiser', 'tug', 'crescent', 'jelly', 'dart', 'bubble'];
const PAINT_BASE = ['aurora', 'ember', 'tide', 'violet', 'sunset', 'candy', 'void', 'moss', 'gold', 'mint', 'midnight'];
const PART_BASE = [null, 'dish', 'fin', 'ring', 'lantern', 'garden', 'booster', 'sail', 'lights'];
const EXT_PLACEHOLDERS = ['wish', 'need', 'strength', 'risk', 'resource', 'help', 'stage'];
const COSMETIC_EXTRA = {
  eyes: ['star', 'heart', 'galaxy', 'prism'],
  pattern: ['floral', 'circuit', 'bubbles', 'confetti'],
  clothes: ['cosy_hoodie', 'star_jacket', 'diplomat_coat', 'starlit_overalls'],
  accessory: ['headphones', 'tiny_crown', 'camera', 'moth', 'round_glasses_gold'],
  paint: ['rose', 'cloud', 'lava', 'sakura'],
  part: ['library', 'flag', 'kite', 'cactus']
};
const SPEAKERS = ['client', 'partner', 'family', 'leader', 'colleague', 'narrator', 'player', 'system'];
const QUALITIES = ['best', 'good', 'mixed', 'poor', 'harmful'];
const HIDDEN_KEYS = ['trust', 'needs', 'risk', 'motivation', 'resources'];
const HIDDEN_EFFECT_BOUNDS = 20;
const GLOBAL_EFFECT_BOUNDS = { reputation: 5, tension: 10, ziki: 15 };
const EXPECTED_POLITICAL_FLAGS = {
  vainola: 'vainola_wellbeing_pact',
  kryllos: 'kryllos_chorus_accord',
  thalassar: 'thalassar_dream_tide_treaty',
  ferrosol: 'ferrosol_safety_pact',
  epoch: 'epoch_unraveling_accord',
  prismara: 'prismara_tariff_truce'
};
const EXPECTED_CLIENTS_PER_PLANET = 5;
const QUIZ_CATEGORIES = ['Biopsychosocial model', 'Prevention levels', 'Client-centred work', 'Empowerment', 'Ethics and values', 'Crisis work', 'Intervention methods', 'Service systems', 'Recording & documentation', 'Key terms'];
const EXPECTED_QUIZ_CATEGORY_COUNTS = {
  'Biopsychosocial model': 13, 'Prevention levels': 13, 'Client-centred work': 13, 'Empowerment': 13,
  'Ethics and values': 13, 'Crisis work': 13, 'Intervention methods': 26, 'Service systems': 13,
  'Recording & documentation': 13, 'Key terms': 26
};

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

function validatePortrait(p, where, { requireExtras = false } = {}) {
  if (!isObj(p)) { addError(`${where}: portrait missing`); return; }
  if (!BODY_VALUES.includes(p.body)) addError(`${where}: invalid portrait.body ${p.body}`);
  if (!LIMB_VALUES.includes(p.limbs)) addError(`${where}: invalid portrait.limbs ${p.limbs}`);
  if (!EYE_BASE.includes(p.eyes)) addError(`${where}: invalid portrait.eyes ${p.eyes}`);
  if (!MOUTH_VALUES.includes(p.mouth)) addError(`${where}: invalid portrait.mouth ${p.mouth}`);
  if (!PATTERN_BASE.includes(p.pattern)) addError(`${where}: invalid portrait.pattern ${p.pattern}`);
  for (const k of ['primary', 'secondary', 'accent']) if (!isHex(p[k])) addError(`${where}: invalid portrait.${k} ${p[k]}`);
  if (requireExtras) {
    if (p.clothes !== null && p.clothes !== undefined && !CLOTHES_BASE.includes(p.clothes) && !COSMETIC_EXTRA.clothes.includes(p.clothes)) addError(`${where}: invalid creature.clothes ${p.clothes}`);
    if (p.accessory !== null && p.accessory !== undefined && !ACCESSORY_BASE.includes(p.accessory) && !COSMETIC_EXTRA.accessory.includes(p.accessory)) addError(`${where}: invalid creature.accessory ${p.accessory}`);
  }
}

function collectConditionRefs(cond, bucket, where) {
  if (!cond || typeof cond !== 'object') return;
  for (const key of ['flagsAll', 'flagsAny', 'notFlags']) {
    if (cond[key] !== undefined) {
      if (!Array.isArray(cond[key])) { addError(`${where}: ${key} must be an array`); continue; }
      for (const f of cond[key]) bucket.clientFlags.add(f);
    }
  }
  for (const key of ['globalFlagsAll', 'globalFlagsAny', 'notGlobalFlags']) {
    if (cond[key] !== undefined) {
      if (!Array.isArray(cond[key])) { addError(`${where}: ${key} must be an array`); continue; }
      for (const f of cond[key]) bucket.globalFlags.add(f);
    }
  }
  const okCondKeys = new Set(['session', 'flagsAll', 'flagsAny', 'notFlags', 'globalFlagsAll', 'globalFlagsAny', 'notGlobalFlags', 'war', 'minTrust', 'maxTrust', 'minNeeds', 'maxNeeds', 'minRisk', 'maxRisk', 'minMotivation', 'maxMotivation', 'minResources', 'maxResources', 'minReputation', 'maxReputation', 'minTension', 'maxTension']);
  for (const k of Object.keys(cond)) if (!okCondKeys.has(k)) addWarn(`${where}: unrecognised condition key "${k}"`);
}

// ---------------------------------------------------------------------------
// Core files
// ---------------------------------------------------------------------------
const game = await readJson('game.json');
if (game) {
  if (!isObj(game.start)) addError('game.json: start missing');
  if (!isObj(game.clock) || !Array.isArray(game.clock.meetingHours)) addError('game.json: clock.meetingHours missing');
  if (!isObj(game.scoring)) addError('game.json: scoring missing');
  if (game.start && !['ziki', 'reputation', 'tension'].every((k) => isNum(game.start[k]))) addError('game.json: start values must be numbers');
}

const rolesData = await readJson('roles.json');
const roles = (rolesData && rolesData.roles) || [];
const roleIds = new Set(roles.map((r) => r.id));
for (const id of OCC_ROLES) if (!roleIds.has(id)) addError(`roles.json: missing role ${id}`);
if (roles.length !== 7) addWarn(`roles.json: expected 7 roles, found ${roles.length}`);
for (const r of roles) {
  if (!isNonEmptyString(r.label) || !isNonEmptyString(r.description) || !Array.isArray(r.typicalMethods) || !r.typicalMethods.length) addError(`roles.json: role ${r.id} missing fields`);
}

const planetsData = await readJson('planets.json');
const planets = (planetsData && planetsData.planets) || [];
const planetById = new Map(planets.map((p) => [p.id, p]));
if (planets.length < 6) addError(`planets.json: expected at least 6 planets, found ${planets.length}`);
const planetIds = new Set();
for (const p of planets) {
  const w = `planets.json/${p.id}`;
  if (!isNonEmptyString(p.id)) { addError('planets.json: planet without id'); continue; }
  if (planetIds.has(p.id)) addError(`${w}: duplicate planet id`);
  planetIds.add(p.id);
  for (const k of ['name', 'tagline', 'description', 'look', 'culture', 'politics', 'supernatural']) if (!isNonEmptyString(p[k])) addError(`${w}: missing ${k}`);
  if (!isObj(p.species) || !isNonEmptyString(p.species.name) || !isNonEmptyString(p.species.description) || !Array.isArray(p.species.traits)) addError(`${w}: species fields missing`);
  if (!isObj(p.palette) || !['skyTop', 'skyBottom', 'accent', 'accent2', 'ground', 'glow'].every((k) => isHex(p.palette[k]))) addError(`${w}: palette hex values missing/invalid`);
  if (!isObj(p.leader) || !isNonEmptyString(p.leader.name) || !isNonEmptyString(p.leader.title)) addError(`${w}: leader fields missing`);
  else validatePortrait(p.leader.portrait, `${w}.leader.portrait`);
  if (!isObj(p.dispute) || !isNonEmptyString(p.dispute.title) || !isNonEmptyString(p.dispute.summary) || !Array.isArray(p.dispute.factions) || p.dispute.factions.length < 2) addError(`${w}: dispute fields missing`);
  else for (const f of p.dispute.factions) if (!isNonEmptyString(f.name) || !isNonEmptyString(f.goal)) addError(`${w}: faction fields missing`);
  if (!isObj(p.map) || !isNum(p.map.x) || !isNum(p.map.y) || p.map.x < 0 || p.map.x > 100 || p.map.y < 0 || p.map.y > 100) addError(`${w}: invalid map position`);
}

// Documentation bank
const docBank = await readJson('documentation.json');
const docIds = new Map(); // id -> {section, category}
const CATS = ['observations', 'needs', 'protective', 'risks', 'planned'];
const SECTIONS = ['bio', 'psych', 'social'];
if (docBank) {
  if (!Array.isArray(docBank.categories) || docBank.categories.map((c) => c.id).join(',') !== CATS.join(',')) addError(`documentation.json: categories must be ${CATS.join(', ')}`);
  for (const sec of SECTIONS) {
    if (!docBank.sections || !isObj(docBank.sections[sec])) { addError(`documentation.json: missing section ${sec}`); continue; }
    const s = docBank.sections[sec];
    if (!isNonEmptyString(s.label) || !isNonEmptyString(s.hint)) addError(`documentation.json/${sec}: label/hint missing`);
    for (const cat of CATS) {
      const arr = s.options && s.options[cat];
      if (!Array.isArray(arr) || !arr.length) { addError(`documentation.json/${sec}.${cat}: options missing`); continue; }
      for (const o of arr) {
        if (!isNonEmptyString(o.id) || !isNonEmptyString(o.label)) { addError(`documentation.json/${sec}.${cat}: option missing id/label`); continue; }
        if (docIds.has(o.id)) addError(`documentation.json: duplicate option id ${o.id}`);
        const prefix = { bio: 'bio_', psych: 'psy_', social: 'soc_' }[sec];
        const catFrag = { observations: '_obs_', needs: '_need_', protective: '_pro_', risks: '_risk_', planned: '_plan_' }[cat];
        if (!o.id.startsWith(prefix) || !o.id.includes(catFrag)) addWarn(`documentation.json: id ${o.id} does not follow ${prefix}*${catFrag}* convention`);
        docIds.set(o.id, { section: sec, category: cat });
      }
    }
  }
} else {
  for (const sec of SECTIONS) addError('documentation.json missing');
}

// ---------------------------------------------------------------------------
// Cosmetics
// ---------------------------------------------------------------------------
const cosmeticsData = await readJson('cosmetics.json');
const cosmetics = (cosmeticsData && cosmeticsData.items) || [];
const cosmeticIds = new Set();
const cosmeticValuesBySlot = { eyes: new Set(), pattern: new Set(), clothes: new Set(), accessory: new Set(), paint: new Set(), part: new Set() };
for (const item of cosmetics) {
  const w = `cosmetics.json/${item.id}`;
  if (!isNonEmptyString(item.id) || cosmeticIds.has(item.id)) addError(`${w}: invalid or duplicate id`);
  cosmeticIds.add(item.id);
  if (!['creature', 'ship'].includes(item.target)) addError(`${w}: invalid target`);
  if (!['eyes', 'pattern', 'clothes', 'accessory', 'paint', 'part'].includes(item.slot)) addError(`${w}: invalid slot`);
  if (item.target === 'creature' && ['paint', 'part'].includes(item.slot)) addError(`${w}: creature item cannot use slot ${item.slot}`);
  if (item.target === 'ship' && ['eyes', 'pattern', 'clothes', 'accessory'].includes(item.slot)) addError(`${w}: ship item cannot use slot ${item.slot}`);
  if (!isNonEmptyString(item.name) || !isNonEmptyString(item.description)) addError(`${w}: name/description missing`);
  if (!isNum(item.price) || item.price < 10 || item.price > 500) addError(`${w}: price invalid`);
  const allowed = { eyes: [...EYE_BASE, ...COSMETIC_EXTRA.eyes], pattern: [...PATTERN_BASE, ...COSMETIC_EXTRA.pattern], clothes: [...CLOTHES_BASE.filter(Boolean), ...COSMETIC_EXTRA.clothes], accessory: [...ACCESSORY_BASE.filter(Boolean), ...COSMETIC_EXTRA.accessory], paint: [...PAINT_BASE, ...COSMETIC_EXTRA.paint], part: [...PART_BASE.filter(Boolean), ...COSMETIC_EXTRA.part] };
  if (!allowed[item.slot] || !allowed[item.slot].includes(item.value)) addError(`${w}: value ${item.value} not renderable in slot ${item.slot}`);
  else {
    if (cosmeticValuesBySlot[item.slot].has(item.value)) addError(`${w}: duplicate value ${item.value} in slot ${item.slot}`);
    cosmeticValuesBySlot[item.slot].add(item.value);
  }
}
const allCreature = {
  body: BODY_VALUES, limbs: LIMB_VALUES,
  eyes: [...EYE_BASE, ...cosmeticValuesBySlot.eyes], mouth: MOUTH_VALUES,
  pattern: [...PATTERN_BASE, ...cosmeticValuesBySlot.pattern],
  clothes: [...CLOTHES_BASE, ...cosmeticValuesBySlot.clothes],
  accessory: [...ACCESSORY_BASE, ...cosmeticValuesBySlot.accessory]
};
const allShip = { hull: HULL_VALUES, paint: [...PAINT_BASE, ...cosmeticValuesBySlot.paint], part: [...PART_BASE, ...cosmeticValuesBySlot.part] };
for (const slot of ['eyes', 'pattern', 'clothes', 'accessory', 'paint', 'part']) if (cosmeticValuesBySlot[slot].size === 0) addWarn(`cosmetics.json: no items for slot ${slot}`);

// ---------------------------------------------------------------------------
// Cases
// ---------------------------------------------------------------------------
const indexPath = join(DATA, 'cases', 'index.json');
let indexFiles = [];
if (!existsSync(indexPath)) addError('cases/index.json missing (run node scripts/build-index.mjs)');
else {
  const idx = await readJson('cases/index.json');
  indexFiles = (idx && idx.files) || [];
  if (!Array.isArray(indexFiles) || !indexFiles.length) addError('cases/index.json: files array empty');
}
const actualFiles = [];
for (const p of planets) {
  const dir = join(DATA, 'cases', p.id);
  if (!existsSync(dir)) { addError(`cases/${p.id}: folder missing`); continue; }
  const entries = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  for (const f of entries) actualFiles.push(`${p.id}/${f}`);
  if (entries.length < EXPECTED_CLIENTS_PER_PLANET) addError(`cases/${p.id}: expected ${EXPECTED_CLIENTS_PER_PLANET} client files, found ${entries.length}`);
  for (const f of actualFiles.filter((x) => x.startsWith(p.id + '/'))) if (!indexFiles.includes(f)) addError(`cases/index.json: missing entry ${f} (run node scripts/build-index.mjs)`);
}
for (const f of indexFiles) if (!actualFiles.includes(f)) addError(`cases/index.json: lists nonexistent file ${f}`);

const clientIds = new Set();
const clientById = new Map();
const globalFlagSetters = new Set();
const clientsByPlanet = new Map();
let totalSessions = 0;
let totalNodes = 0;
let totalOptions = 0;
let politicalCount = 0;

for (const f of indexFiles) {
  let c;
  try {
    c = JSON.parse(await readFile(join(DATA, 'cases', f), 'utf8'));
  } catch (err) {
    addError(`cases/${f}: ${err.message}`);
    continue;
  }
  const w = `cases/${f}`;
  if (!isObj(c)) { addError(`${w}: not an object`); continue; }
  if (!isNonEmptyString(c.id)) { addError(`${w}: missing id`); continue; }
  if (clientIds.has(c.id)) addError(`${w}: duplicate client id ${c.id}`);
  clientIds.add(c.id);
  clientById.set(c.id, c);
  const planet = planetById.get(c.planetId);
  if (!planet) addError(`${w}: unknown planetId ${c.planetId}`);
  if (!roleIds.has(c.role)) addError(`${w}: unknown role ${c.role}`);
  if (!f.startsWith(`${c.planetId}/`)) addError(`${w}: file is not in folder ${c.planetId}`);
  if (!clientIds.has(c.id)) continue;
  if (!clientsByPlanet.has(c.planetId)) clientsByPlanet.set(c.planetId, []);
  clientsByPlanet.get(c.planetId).push(c);
  for (const k of ['name', 'species', 'pronouns', 'ageStage', 'tagline', 'summary']) if (!isNonEmptyString(c[k])) addError(`${w}: missing ${k}`);
  if (planet && c.species !== planet.species.name) addWarn(`${w}: species "${c.species}" differs from planet species "${planet.species.name}"`);
  validatePortrait(c.portrait, `${w}.portrait`);
  if (!isObj(c.situation)) addError(`${w}: situation missing`);
  else {
    for (const k of ['developmentalStage', 'biological', 'psychological', 'social']) if (!isNonEmptyString(c.situation[k])) addError(`${w}: situation.${k} missing`);
    for (const k of ['serviceNeeds', 'wishes', 'riskFactors', 'protectiveFactors', 'strengths']) if (!Array.isArray(c.situation[k]) || !c.situation[k].length) addError(`${w}: situation.${k} must be a non-empty array`);
    if (!['universal', 'selective', 'indicated'].includes(c.situation.preventionLevel)) addError(`${w}: invalid preventionLevel ${c.situation.preventionLevel}`);
  }
  if (!isObj(c.hidden)) addError(`${w}: hidden missing`);
  else for (const k of HIDDEN_KEYS) if (!isNum(c.hidden[k]) || c.hidden[k] < 0 || c.hidden[k] > 100) addError(`${w}: hidden.${k} must be 0-100`);
  if (!Array.isArray(c.methods) || !c.methods.length) addError(`${w}: methods must be a non-empty array`);
  if (!isObj(c.political) || typeof c.political.isLeader !== 'boolean' || !isNonEmptyString(c.political.stakes)) addError(`${w}: political object missing/invalid`);
  if (c.political && c.political.isLeader) {
    politicalCount++;
    if (planet && c.name !== planet.leader.name) addWarn(`${w}: political leader name "${c.name}" differs from planet leader "${planet.leader.name}"`);
  }
  if (!Array.isArray(c.sessions) || c.sessions.length < 3) { addError(`${w}: needs at least 3 sessions, found ${Array.isArray(c.sessions) ? c.sessions.length : 0}`); continue; }

  const allSetFlags = new Set();
  const allSetGlobalFlags = new Set();
  const sessionFlagUses = new Map(); // session id -> Set(flags referenced)
  const seenSessionIds = new Set();
  const sortedSessions = [...c.sessions].sort((a, b) => (a.visit || 0) - (b.visit || 0));
  let prevSessionId = null;
  let hasPoliticalKind = false;

  for (let si = 0; si < sortedSessions.length; si++) {
    const s = sortedSessions[si];
    const sw = `${w}::${s.id || 'session' + si}`;
    if (!isNonEmptyString(s.id)) { addError(`${sw}: missing id`); continue; }
    if (seenSessionIds.has(s.id)) addError(`${sw}: duplicate session id`);
    seenSessionIds.add(s.id);
    const expectedVisit = Number(s.visit);
    if (!Number.isInteger(expectedVisit) || expectedVisit < 1) addError(`${sw}: invalid visit ${s.visit}`);
    if (expectedVisit !== si + 1) addError(`${sw}: visits should be sequential 1..n (found ${s.visit} at position ${si + 1})`);
    const validKinds = expectedVisit === 1 ? ['initial'] : ['return', 'political'];
    if (!validKinds.includes(s.kind)) addError(`${sw}: invalid kind "${s.kind}" for visit ${s.visit} (expected ${validKinds.join('/')})`);
    if (s.kind === 'political') hasPoliticalKind = true;
    for (const k of ['title', 'summary', 'requestMessage']) if (!isNonEmptyString(s[k])) addError(`${sw}: missing ${k}`);
    if (!isNum(s.durationMin) || ![30, 60].includes(s.durationMin)) addError(`${sw}: durationMin invalid`);
    if (!isObj(s.requires)) addError(`${sw}: requires missing`);
    else {
      if (expectedVisit === 1 && s.requires.session !== null && s.requires.session !== undefined) addError(`${sw}: first session requires.session must be null`);
      if (expectedVisit > 1) {
        if (s.requires.session !== prevSessionId) addError(`${sw}: requires.session should be "${prevSessionId}" (found "${s.requires.session}")`);
      }
    }
    const refs = new Set();
    const grefs = new Set();
    collectConditionRefs({ ...(s.requires || {}), session: undefined }, { clientFlags: refs, globalFlags: grefs }, sw + '.requires');
    if (s.requires && s.requires.session && !seenSessionIds.has(s.requires.session) && s.requires.session !== prevSessionId) addError(`${sw}: requires unknown/unavailable previous session ${s.requires.session}`);
    if (!isObj(s.nodes)) { addError(`${sw}: nodes missing`); continue; }
    const nodeIds = Object.keys(s.nodes);
    for (const nid of nodeIds) if (!/^[a-zA-Z0-9_]+$/.test(nid)) addError(`${sw}: node id "${nid}" should use letters/numbers/underscore`);
    if (!isNonEmptyString(s.start) || !s.nodes[s.start]) addError(`${sw}: start node "${s.start}" not found in nodes`);
    if (s.startVariants !== undefined) {
      if (!Array.isArray(s.startVariants)) addError(`${sw}: startVariants must be an array`);
      else for (const sv of s.startVariants) {
        if (!s.nodes[sv.node]) addError(`${sw}: startVariants references unknown node "${sv.node}"`);
        collectConditionRefs(sv.when, { clientFlags: refs, globalFlags: grefs }, sw + '.startVariants');
      }
    }
    const sessionFlags = new Set();
    sessionFlagUses.set(s.id, sessionFlags);
    const adjacency = new Map();
    let decisionNodes = 0;
    let totalOptionsInSession = 0;
    for (const [nid, node] of Object.entries(s.nodes)) {
      const nw = `${sw}.nodes.${nid}`;
      if (!isObj(node)) { addError(`${nw}: not an object`); continue; }
      if (node.end === true) {
        if (Array.isArray(node.options) && node.options.length) addError(`${nw}: terminal node must not have options`);
        if (!SPEAKERS.includes(node.speaker)) addError(`${nw}: invalid speaker "${node.speaker}"`);
        if (!isNonEmptyString(node.text)) addError(`${nw}: terminal text missing`);
        adjacency.set(nid, []);
        continue;
      }
      decisionNodes++;
      if (!SPEAKERS.includes(node.speaker)) addError(`${nw}: invalid speaker "${node.speaker}"`);
      if (!isNonEmptyString(node.text)) addError(`${nw}: text missing`);
      if (node.textVariants !== undefined) {
        if (!Array.isArray(node.textVariants)) addError(`${nw}: textVariants must be an array`);
        else for (const tv of node.textVariants) {
          if (!isNonEmptyString(tv.text)) addError(`${nw}: textVariant missing text`);
          collectConditionRefs(tv.when, { clientFlags: refs, globalFlags: grefs }, nw + '.textVariants');
        }
      }
      if (!Array.isArray(node.options) || node.options.length < 3 || node.options.length > 5) {
        addError(`${nw}: decision node must have 3-5 options (found ${Array.isArray(node.options) ? node.options.length : 0})`);
        if (!Array.isArray(node.options)) continue;
      }
      adjacency.set(nid, []);
      for (let oi = 0; oi < node.options.length; oi++) {
        const o = node.options[oi];
        const ow = `${nw}.options[${oi}]`;
        totalOptions++;
        totalOptionsInSession++;
        if (!isNonEmptyString(o.text)) addError(`${ow}: text missing`);
        if (!QUALITIES.includes(o.quality)) addError(`${ow}: invalid quality "${o.quality}"`);
        if (!Number.isInteger(o.score) || o.score < -5 || o.score > 5) addError(`${ow}: score must be integer -5..5 (found ${o.score})`);
        if (!isNonEmptyString(o.method)) addError(`${ow}: method missing`);
        if (!isNonEmptyString(o.feedback)) addError(`${ow}: feedback missing`);
        if (!isNonEmptyString(o.next)) addError(`${ow}: next missing`);
        else if (o.next !== 'END' && !s.nodes[o.next]) addError(`${ow}: next references unknown node "${o.next}"`);
        else adjacency.get(nid).push(o.next);
        if (o.effects !== undefined) {
          if (!isObj(o.effects)) addError(`${ow}: effects must be an object`);
          else {
            for (const [k, v] of Object.entries(o.effects)) {
              if (!isNum(v)) { addError(`${ow}: effect ${k} must be a number`); continue; }
              if (HIDDEN_KEYS.includes(k) && (v < -HIDDEN_EFFECT_BOUNDS || v > HIDDEN_EFFECT_BOUNDS)) addError(`${ow}: effect ${k}=${v} out of bounds ±${HIDDEN_EFFECT_BOUNDS}`);
              else if (k in GLOBAL_EFFECT_BOUNDS && (v < 0 || v > GLOBAL_EFFECT_BOUNDS[k]) && k !== 'reputation' && k !== 'tension') addError(`${ow}: effect ${k}=${v} out of bounds`);
              else if (k === 'reputation' && Math.abs(v) > GLOBAL_EFFECT_BOUNDS.reputation) addError(`${ow}: effect reputation=${v} out of bounds ±${GLOBAL_EFFECT_BOUNDS.reputation}`);
              else if (k === 'tension' && Math.abs(v) > GLOBAL_EFFECT_BOUNDS.tension) addError(`${ow}: effect tension=${v} out of bounds ±${GLOBAL_EFFECT_BOUNDS.tension}`);
              else if (![...HIDDEN_KEYS, 'reputation', 'tension', 'ziki'].includes(k)) addError(`${ow}: unknown effect key "${k}"`);
            }
          }
        }
        if (o.setFlags !== undefined) {
          if (!Array.isArray(o.setFlags)) addError(`${ow}: setFlags must be array`);
          else for (const fl of o.setFlags) { if (!isNonEmptyString(fl)) addError(`${ow}: invalid setFlag`); else { allSetFlags.add(fl); sessionFlags.add(fl); } }
        }
        const gset = [...(Array.isArray(o.globalFlags) ? o.globalFlags : []), ...(Array.isArray(o.setGlobalFlags) ? o.setGlobalFlags : [])];
        for (const fl of gset) { if (!isNonEmptyString(fl)) addError(`${ow}: invalid global flag`); else { allSetGlobalFlags.add(fl); globalFlagSetters.add(fl); } }
        if (o.when !== undefined) collectConditionRefs(o.when, { clientFlags: refs, globalFlags: grefs }, ow + '.when');
      }
    }
    if (decisionNodes < 3) addError(`${sw}: needs at least 3 decision nodes, found ${decisionNodes}`);
    if (decisionNodes > 5) addWarn(`${sw}: has ${decisionNodes} decision nodes (fine, just long)`);
    // reachability & termination
    const startId = s.nodes[s.start] ? s.start : nodeIds[0];
    const reachable = new Set();
    if (startId) {
      const stack = [startId];
      while (stack.length) {
        const cur = stack.pop();
        if (reachable.has(cur)) continue;
        reachable.add(cur);
        for (const nx of adjacency.get(cur) || []) if (nx !== 'END') stack.push(nx);
      }
      for (const nid of nodeIds) if (!reachable.has(nid)) addError(`${sw}: node "${nid}" is unreachable from start`);
      // every node can reach a terminal
      const canEnd = new Map();
      const visit = (cur, path) => {
        if (canEnd.has(cur)) return canEnd.get(cur);
        if (path.has(cur)) return false;
        const node = s.nodes[cur];
        const outs = adjacency.get(cur) || [];
        if (!node || node.end === true || outs.includes('END')) { canEnd.set(cur, true); return true; }
        path.add(cur);
        const ok = outs.some((nx) => nx === 'END' || visit(nx, path));
        path.delete(cur);
        canEnd.set(cur, ok);
        return ok;
      };
      for (const nid of nodeIds) if (!visit(nid, new Set())) addError(`${sw}: node "${nid}" cannot reach a terminal "end" node or END`);
    }
    // options conditional fallback
    for (const [nid, node] of Object.entries(s.nodes)) {
      if (!Array.isArray(node.options) || !node.options.length) continue;
      const guaranteed = node.options.filter((o) => !o.when || Object.keys(o.when).length === 0).length;
      if (guaranteed < 2) addWarn(`${sw}.${nid}: only ${guaranteed} unconditional option(s); conditional options may hide most choices`);
    }
    // outcomes, debrief
    if (!isObj(s.outcomes) || ['strong', 'mixed', 'poor'].some((k) => !isNonEmptyString(s.outcomes[k]))) addError(`${sw}: outcomes.strong/mixed/poor missing`);
    if (!isObj(s.debrief) || ['method', 'whatWentWell', 'alternatives', 'theory'].some((k) => !isNonEmptyString(s.debrief[k]))) addError(`${sw}: debrief fields missing`);
    // documentation targets
    if (!isObj(s.documentation)) addError(`${sw}: documentation missing`);
    else {
      let pickCount = 0;
      for (const sec of SECTIONS) {
        if (!isObj(s.documentation[sec])) { addError(`${sw}.documentation: missing section ${sec}`); continue; }
        for (const cat of CATS) {
          const arr = s.documentation[sec][cat];
          if (!Array.isArray(arr)) { addError(`${sw}.documentation.${sec}.${cat}: missing array`); continue; }
          for (const id of arr) {
            pickCount++;
            if (!docIds.has(id)) { addError(`${sw}.documentation: unknown pick id "${id}"`); continue; }
            const meta = docIds.get(id);
            if (meta.section !== sec || meta.category !== cat) addError(`${sw}.documentation: pick "${id}" is from ${meta.section}.${meta.category} but placed in ${sec}.${cat}`);
          }
          if (new Set(arr).size !== arr.length) addError(`${sw}.documentation.${sec}.${cat}: duplicate picks`);
        }
      }
      if (pickCount < 8 || pickCount > 24) addError(`${sw}.documentation: expected 10-18 picks (found ${pickCount})`);
      else if (pickCount < 10 || pickCount > 18) addWarn(`${sw}.documentation: ${pickCount} picks (recommended 10-18)`);
      if (!isNonEmptyString(s.documentation.feedback)) addError(`${sw}.documentation.feedback missing`);
      for (const sec of SECTIONS) {
        const total = CATS.reduce((n, cat) => n + ((s.documentation[sec] && s.documentation[sec][cat]) || []).length, 0);
        if (total === 0) addWarn(`${sw}.documentation.${sec}: no picks targeted`);
      }
    }
    // political tension effects
    if (c.political && c.political.isLeader) {
      const tensionVals = [];
      for (const node of Object.values(s.nodes)) for (const o of node.options || []) if (o.effects && isNum(o.effects.tension) && o.effects.tension !== 0) tensionVals.push(o.effects.tension);
      if (!tensionVals.some((v) => v < 0)) addWarn(`${sw}: political leader session has no tension-calming option`);
      if (!tensionVals.some((v) => v > 0)) addWarn(`${sw}: political leader session has no tension-escalating option`);
      if (s.kind !== 'political' && expectedVisit > 1) addWarn(`${sw}: political leader's visit>1 session kind is "${s.kind}" (recommended "political")`);
    }
    totalSessions++;
    totalNodes += nodeIds.length;
    totalOptions += 0;
    void totalOptionsInSession;
    prevSessionId = s.id;
  }

  // resolve all flag references
  const missingClientFlags = [...new Set([...refsInClient(allSetFlags, sessionFlagUses)])].filter((f) => !allSetFlags.has(f));
  if (missingClientFlags.length) addError(`${w}: flags referenced in conditions but never set: ${missingClientFlags.join(', ')}`);
  const globalRefs = new Set();
  for (const s of sortedSessions) {
    collectConditionRefs(s.requires, { clientFlags: new Set(), globalFlags: globalRefs }, `${w}::${s.id}.requires`);
    for (const sv of s.startVariants || []) collectConditionRefs(sv.when, { clientFlags: new Set(), globalFlags: globalRefs }, `${w}::${s.id}.startVariants`);
    for (const node of Object.values(s.nodes || {})) {
      for (const tv of node.textVariants || []) collectConditionRefs(tv.when, { clientFlags: new Set(), globalFlags: globalRefs }, `${w}::${s.id}.${tv}`);
      for (const o of node.options || []) collectConditionRefs(o.when, { clientFlags: new Set(), globalFlags: globalRefs }, `${w}::${s.id}.option`);
    }
  }
  // recompute global refs cleanly using helper below (the loose above may include wrong labels; use real pass)
  const grefs2 = collectAllClientGlobalRefs(sortedSessions);
  const missingGlobal = [...grefs2].filter((f) => !allSetGlobalFlags.has(f) && !EXPECTED_POLITICAL_FLAGS_SET.has(f));
  // Note: EXPECTED_POLITICAL_FLAGS_SET is populated later; skip strict global cross-check here, validate after loop.

  // persistent story flags check
  if (!c.political || !c.political.isLeader) {
    const firstSessionFlags = new Set();
    for (const s of sortedSessions) {
      const usedEarlier = [...(sessionFlagUses.get(s.id) || [])].some((f) => firstSessionFlags.has(f));
      if (s.visit > 1 && usedEarlier) c._hasPersistentFlag = true;
      for (const f of s._setFlags || []) firstSessionFlags.add(f);
    }
  } else {
    const expected = EXPECTED_POLITICAL_FLAGS[c.planetId];
    if (expected && !allSetGlobalFlags.has(expected)) addError(`${w}: political leader case must set globalFlags "${expected}" on a constructive path`);
    const expectedLocal = expected;
    if (expected && !allSetGlobalFlags.has(expectedLocal)) addError(`${w}: missing expected global flag ${expectedLocal}`);
  }
  for (const [sid, s] of Object.entries(Object.fromEntries(sortedSessions.map((x) => [x.id, x])))) {
    void sid; void s;
  }
  // store setters per session for persistence calculation (done cleanly below)
  void hasPoliticalKind; void prevSessionId;
}

// The helper above for persistent flags referenced s._setFlags which isn't set; do a clean second pass for per-client flags & persistence.
function refsInClient(_allSetFlags, sessionFlagUses) {
  const refs = new Set();
  for (const set of sessionFlagUses.values()) for (const f of set) refs.add(f);
  return refs;
}
function collectAllClientGlobalRefs(_sessions) { return new Set(); }

// Clean re-scan of cases for flag set/ref analysis + persistent-story + global reference validation.
const allGlobalFlagDefs = new Set(globalFlagSetters);
// add campaign + summit global flags later
const tempCases = [];
for (const f of indexFiles) {
  try { tempCases.push({ file: f, c: JSON.parse(await readFile(join(DATA, 'cases', f), 'utf8')) }); } catch (_e) { /* already reported */ }
}
for (const { file: f, c } of tempCases) {
  const w = `cases/${f}`;
  const setFlags = new Set();
  const setGlobal = new Set();
  const perSessionSet = new Map();
  const perSessionRefs = new Map();
  for (const s of c.sessions || []) {
    const sets = new Set();
    const refs = new Set();
    const grefs = new Set();
    collectConditionRefs({ ...(s.requires || {}), session: undefined }, { clientFlags: refs, globalFlags: grefs }, `${w}::${s.id}.requires`);
    for (const sv of s.startVariants || []) collectConditionRefs(sv.when, { clientFlags: refs, globalFlags: grefs }, `${w}::${s.id}.start`);
    for (const node of Object.values(s.nodes || {})) {
      for (const tv of node.textVariants || []) collectConditionRefs(tv.when, { clientFlags: refs, globalFlags: grefs }, `${w}::s.tv`);
      for (const o of node.options || []) {
        collectConditionRefs(o.when, { clientFlags: refs, globalFlags: grefs }, `${w}::s.opt`);
        for (const fl of o.setFlags || []) sets.add(fl);
        for (const fl of [...(o.globalFlags || []), ...(o.setGlobalFlags || [])]) setGlobal.add(fl);
      }
    }
    perSessionSet.set(s.id, sets);
    perSessionRefs.set(s.id, refs);
    for (const fl of sets) setFlags.add(fl);
    for (const fl of grefs) {
      if (!setGlobal.has(fl) && !allGlobalFlagDefs.has(fl) && !EXPECTED_POLITICAL_FLAGS_SET.has(fl)) addError(`${w}::${s.id}: global flag "${fl}" referenced in condition but not set anywhere`);
    }
  }
  const missing = [...new Set([...perSessionRefs.values()].flatMap((x) => [...x]))].filter((fl) => !setFlags.has(fl));
  if (missing.length) addWarn(`${w}: flags referenced in conditions but never set in this client: ${missing.join(', ')}`);
  const ordered = [...(c.sessions || [])].sort((a, b) => a.visit - b.visit);
  let persistent = false;
  const seenFlags = new Set();
  for (const s of ordered) {
    const refs = perSessionRefs.get(s.id) || new Set();
    if (s.visit > 1 && [...refs].some((fl) => seenFlags.has(fl))) persistent = true;
    for (const fl of perSessionSet.get(s.id) || []) seenFlags.add(fl);
  }
  if (!persistent) addWarn(`${w}: no earlier-session flag appears to affect a later session (persistent story requirement)`);
  const markupWords = [/\bdisorder\b/i, /\bmental illness\b/i, /\baddict\b/i, /\bschizophren/i, /\bdepress(ion|ed)\b/i, /\banxiety disorder\b/i, /\bADHD\b/, /\bautis(m|tic)\b/i];
  // Only check structure labels/wording in debriefs/outcomes/summaries (not quiz/glossary educational content).
  for (const s of c.sessions || []) {
    const texts = [s.summary, s.debrief?.theory, s.debrief?.whatWentWell, s.debrief?.alternatives, s.outcomes?.strong, s.outcomes?.mixed, s.outcomes?.poor].filter(Boolean).join(' ');
    for (const rx of markupWords) if (rx.test(texts)) addWarn(`${w}::${s.id}: possible diagnostic language (${rx}) — review tone (no diagnoses allowed)`);
  }
}

// Ensure each planet has one political leader client
for (const p of planets) {
  const list = clientsByPlanet.get(p.id) || [];
  const leaders = list.filter((c) => c.political && c.political.isLeader);
  if (leaders.length !== 1) addError(`cases/${p.id}: expected exactly 1 political leader client, found ${leaders.length}`);
  const rolesOnPlanet = new Set(list.map((c) => c.role));
  void rolesOnPlanet;
}
if (politicalCount !== planets.length) addError(`cases: expected ${planets.length} political leader clients, found ${politicalCount}`);
const allCaseRoles = new Set([...clientById.values()].map((c) => c.role));
for (const id of OCC_ROLES) {
  const count = [...clientById.values()].filter((c) => c.role === id).length;
  if (count === 0) addError(`cases: role "${id}" has no clients`);
  else if (count < 3) addWarn(`cases: role "${id}" has only ${count} clients (solo-role playthrough may be short)`);
}
if (clientById.size < 30) addError(`cases: expected at least 30 clients, found ${clientById.size}`);

// ---------------------------------------------------------------------------
// Routes (v2: different travel times per route)
// ---------------------------------------------------------------------------
const routesData = await readJson('routes.json');
if (routesData) {
  if (!Array.isArray(routesData.routes) || !routesData.routes.length) addError('routes.json: routes array missing');
  else {
    const seenPairs = new Map();
    for (const r of routesData.routes) {
      const w = `routes.json/${r.from}-${r.to}`;
      if (!planetIds.has(r.from) || !planetIds.has(r.to) || r.from === r.to) { addError(`${w}: unknown or same planet`); continue; }
      const key = [r.from, r.to].sort().join('|');
      if (seenPairs.has(key)) addError(`${w}: duplicate route pair ${key}`);
      seenPairs.set(key, r.hours);
      if (!isNum(r.hours) || r.hours < 0.5 || r.hours > 4 || Math.abs(r.hours * 2 - Math.round(r.hours * 2)) > 0.001) addError(`${w}: hours must be 0.5–4 in half-hour steps (found ${r.hours})`);
    }
    for (let i = 0; i < planets.length; i++) for (let j = i + 1; j < planets.length; j++) {
      const key = [planets[i].id, planets[j].id].sort().join('|');
      if (!seenPairs.has(key)) addError(`routes.json: missing route between ${planets[i].id} and ${planets[j].id}`);
    }
    const vals = [...seenPairs.values()];
    if (new Set(vals).size < 2) addWarn('routes.json: all travel times are the same; different routes are expected to vary');
  }
}

// ---------------------------------------------------------------------------
// Extension modules (v2: adaptive exchanges for 5 / 10 exchange conversations)
// ---------------------------------------------------------------------------
const extData = await readJson('extensions.json');
if (extData) {
  if (!Array.isArray(extData.modules) || extData.modules.length < 8) addError(`extensions.json: expected at least 8 modules, found ${Array.isArray(extData.modules) ? extData.modules.length : 0}`);
  const extIds = new Set();
  for (const mod of extData.modules || []) {
    const w = `extensions.json/${mod.id}`;
    if (!isNonEmptyString(mod.id) || extIds.has(mod.id)) addError(`${w}: missing/duplicate id`);
    extIds.add(mod.id);
    if (!isNonEmptyString(mod.text)) addError(`${w}: text missing`);
    else for (const m of mod.text.matchAll(/\{(\w+)\}/g)) if (!EXT_PLACEHOLDERS.includes(m[1])) addError(`${w}: unknown placeholder {${m[1]}}`);
    if (!Array.isArray(mod.options) || mod.options.length < 3 || mod.options.length > 5) addError(`${w}: needs 3-5 options`);
    else for (const o of mod.options) {
      if (!isNonEmptyString(o.text) || !isNonEmptyString(o.method) || !isNonEmptyString(o.feedback)) addError(`${w}: option missing text/method/feedback`);
      if (!QUALITIES.includes(o.quality)) addError(`${w}: invalid quality ${o.quality}`);
      if (!Number.isInteger(o.score) || o.score < -5 || o.score > 5) addError(`${w}: invalid score ${o.score}`);
      if (o.effects) for (const [k, v] of Object.entries(o.effects)) {
        if (!isNum(v)) addError(`${w}: effect ${k} not numeric`);
        else if (HIDDEN_KEYS.includes(k) && Math.abs(v) > 10) addError(`${w}: effect ${k} out of extension bounds ±10`);
        else if (![...HIDDEN_KEYS, 'ziki'].includes(k)) addError(`${w}: unknown/forbidden effect key ${k} in extension`);
      }
      for (const m of String(o.text).matchAll(/\{(\w+)\}/g)) if (!EXT_PLACEHOLDERS.includes(m[1])) addError(`${w}: option has unknown placeholder {${m[1]}}`);
    }
    const scores = (mod.options || []).map((o) => o.score);
    if (!scores.some((s) => s >= 3)) addError(`${w}: needs at least one strong option (score >= 3)`);
    if (!scores.some((s) => s <= 0)) addWarn(`${w}: no mixed/poor option for contrast`);
  }
}

// ---------------------------------------------------------------------------
// Campaign
// ---------------------------------------------------------------------------
const campaign = await readJson('campaign.json');
const campaignFlags = new Set();
const leaderFlagList = Object.values(EXPECTED_POLITICAL_FLAGS);
if (campaign) {
  for (const k of ['warThreshold', 'finaleMinSessions', 'finaleMinDay', 'unlockEverySessions']) if (!isNum(campaign[k])) addError(`campaign.json: ${k} must be a number`);
  if (!Array.isArray(campaign.events) || campaign.events.length < 2) addError('campaign.json: at least 2 events required');
  const evIds = new Set();
  const checkOption = (o, w, isSummit = false) => {
    if (!isNonEmptyString(o.text) || !isNonEmptyString(o.outcome)) addError(`${w}: text/outcome missing`);
    if (!isObj(o.effects)) addError(`${w}: effects missing`);
    else {
      if (o.effects.tension !== undefined && (!isNum(o.effects.tension) || o.effects.tension < -20 || o.effects.tension > 20)) addError(`${w}: tension effect out of bounds −20..20`);
      if (o.effects.reputation !== undefined && (!isNum(o.effects.reputation) || Math.abs(o.effects.reputation) > 8)) addError(`${w}: reputation effect out of bounds ±8`);
      if (o.effects.ziki !== undefined && (!isNum(o.effects.ziki) || o.effects.ziki < 0 || o.effects.ziki > 50)) addError(`${w}: ziki effect out of bounds 0..50`);
    }
    const gl = [...(o.globalFlags || []), ...(o.setGlobalFlags || [])];
    for (const f of gl) campaignFlags.add(f);
    if (o.when !== undefined) {
      const b = { clientFlags: new Set(), globalFlags: new Set() };
      collectConditionRefs(o.when, b, w + '.when');
      // validated later after all campaign flags known
    }
  };
  for (const ev of campaign.events || []) {
    const ew = `campaign.json/event/${ev.id}`;
    if (!isNonEmptyString(ev.id) || evIds.has(ev.id)) addError(`${ew}: missing/duplicate id`);
    evIds.add(ev.id);
    if (!isObj(ev.trigger) || (!isNum(ev.trigger.completedSessions) && !isNum(ev.trigger.day))) addError(`${ew}: trigger missing`);
    for (const k of ['title', 'from', 'body']) if (!isNonEmptyString(ev[k])) addError(`${ew}: missing ${k}`);
    if (!Array.isArray(ev.options) || ev.options.length < 3) addError(`${ew}: needs at least 3 options`);
    else ev.options.forEach((o, i) => checkOption(o, `${ew}.options[${i}]`));
    const unconditional = (ev.options || []).filter((o) => !o.when).length;
    if (unconditional < 3) addWarn(`${ew}: only ${unconditional} unconditional option(s)`);
  }
  if (!isObj(campaign.summit) || !isArrayNonEmpty(campaign.summit.options)) addError('campaign.json: summit objects/options missing');
  else {
    if (!isNonEmptyString(campaign.summit.title) || !isNonEmptyString(campaign.summit.body)) addError('campaign.json/summit: title/body missing');
    campaign.summit.options.forEach((o, i) => checkOption(o, `campaign.json/summit.options[${i}]`, true));
    if (campaign.summit.options.filter((o) => !o.when).length < 3) addWarn('campaign.json/summit: fewer than 3 unconditional options');
  }
  if (!Array.isArray(campaign.endings) || campaign.endings.length < 4) addError('campaign.json: at least 4 endings required');
  else {
    const endingIds = new Set();
    let catchAllPeace = false, catchAllWar = false, anyPeace = false, anyWar = false;
    for (const e of campaign.endings) {
      const ew = `campaign.json/ending/${e.id}`;
      if (!isNonEmptyString(e.id) || endingIds.has(e.id)) addError(`${ew}: missing/duplicate id`);
      endingIds.add(e.id);
      for (const k of ['title', 'text', 'advice']) if (!isNonEmptyString(e[k])) addError(`${ew}: missing ${k}`);
      const when = e.when || {};
      if (!isObj(when)) addError(`${ew}: when must be object`);
      else {
        const keys = new Set(['war', 'minReputation', 'maxReputation', 'minTension', 'maxTension', 'globalFlagsAll', 'globalFlagsAny', 'notGlobalFlags']);
        for (const k of Object.keys(when)) if (!keys.has(k)) addError(`${ew}: unknown when key "${k}"`);
        if (when.war === true) anyWar = true; else anyPeace = true;
        const otherKeys = Object.keys(when).filter((k) => k !== 'war');
        if (when.war === true && otherKeys.length === 0) catchAllWar = true;
        if (otherKeys.length === 0 && when.war !== true) catchAllPeace = true;
      }
    }
    if (!catchAllPeace) addError('campaign.json/endings: need a catch-all peaceful ending (when without war:true constraints)');
    if (!catchAllWar) addError('campaign.json/endings: need a catch-all war ending (when {"war": true} only)');
    if (!anyWar) addError('campaign.json/endings: need at least one war ending');
    if (!anyPeace) addError('campaign.json/endings: need at least one peace ending');
  }
  // validate campaign option conditions reference known global flags
  const knownCampaignGlobalFlags = new Set([...campaignFlags, ...leaderFlagList, ...allGlobalFlagDefs]);
  const checkCondGlobal = (cond, w) => {
    if (!cond) return;
    for (const key of ['globalFlagsAll', 'globalFlagsAny', 'notGlobalFlags']) {
      for (const f of cond[key] || []) if (!knownCampaignGlobalFlags.has(f)) addError(`${w}: condition references unknown global flag "${f}"`);
    }
  };
  for (const ev of campaign.events || []) (ev.options || []).forEach((o, i) => checkCondGlobal(o.when, `campaign.json/event/${ev.id}.options[${i}]`));
  (campaign.summit?.options || []).forEach((o, i) => checkCondGlobal(o.when, `campaign.json/summit.options[${i}]`));
  // ensure summit conditional accord option references leader flags
  for (const o of [...(campaign.events || []).flatMap((e) => e.options || []), ...(campaign.summit?.options || [])]) {
    if (o.when?.globalFlagsAny) for (const f of o.when.globalFlagsAny) if (!leaderFlagList.includes(f) && !campaignFlags.has(f)) addWarn(`campaign.json: globalFlagsAny references "${f}" which may not be achievable`);
  }
  // Validate global flag references inside client conditions now that campaign flags are known.
  // A client may reference a global flag that any of its sessions can set (typically s2 -> s3), so check client-wide.
  for (const { file: f, c } of tempCases) {
    const clientGlobal = new Set();
    for (const s of c.sessions || []) for (const node of Object.values(s.nodes || {})) for (const o of node.options || []) {
      for (const fl of [...(o.globalFlags || []), ...(o.setGlobalFlags || [])]) clientGlobal.add(fl);
    }
    for (const s of c.sessions || []) {
      const grefs = new Set();
      const dummy = new Set();
      collectConditionRefs({ ...(s.requires || {}), session: undefined }, { clientFlags: dummy, globalFlags: grefs }, 'x');
      for (const sv of s.startVariants || []) collectConditionRefs(sv.when, { clientFlags: dummy, globalFlags: grefs }, 'x');
      for (const node of Object.values(s.nodes || {})) {
        for (const tv of node.textVariants || []) collectConditionRefs(tv.when, { clientFlags: dummy, globalFlags: grefs }, 'x');
        for (const o of node.options || []) collectConditionRefs(o.when, { clientFlags: dummy, globalFlags: grefs }, 'x');
      }
      for (const fl of grefs) if (!clientGlobal.has(fl) && !campaignFlags.has(fl)) addError(`cases/${f}::${s.id}: global flag "${fl}" referenced in condition but never set in this client or campaign`);
    }
  }
}

function isArrayNonEmpty(v) { return Array.isArray(v) && v.length > 0; }

// ---------------------------------------------------------------------------
// Quiz
// ---------------------------------------------------------------------------
const quiz = await readJson('quiz.json');
if (quiz) {
  if (!Array.isArray(quiz.questions)) addError('quiz.json: questions array missing');
  else {
    if (quiz.questions.length < 150) addError(`quiz.json: expected at least 150 questions, found ${quiz.questions.length}`);
    const ids = new Set();
    const catCounts = {};
    const ansCounts = [0, 0, 0, 0];
    const texts = new Set();
    for (let i = 0; i < quiz.questions.length; i++) {
      const q = quiz.questions[i];
      const w = `quiz.json/questions[${i}]/${q.id || ''}`;
      if (!isNonEmptyString(q.id) || ids.has(q.id)) addError(`${w}: missing/duplicate id`);
      ids.add(q.id);
      if (!QUIZ_CATEGORIES.includes(q.category)) addError(`${w}: invalid category "${q.category}"`);
      catCounts[q.category] = (catCounts[q.category] || 0) + 1;
      if (!['core', 'applied', 'challenge'].includes(q.difficulty)) addWarn(`${w}: unusual difficulty "${q.difficulty}"`);
      if (!isNonEmptyString(q.question)) addError(`${w}: question missing`);
      if (texts.has(q.question)) addError(`${w}: duplicate question text`);
      texts.add(q.question);
      if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => !isNonEmptyString(o))) addError(`${w}: must have 4 non-empty options`);
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) addError(`${w}: answer must be 0-3`);
      else ansCounts[q.answer]++;
      if (!isNonEmptyString(q.explanation) || q.explanation.length < 25) addError(`${w}: explanation missing/too short`);
    }
    for (const [cat, expected] of Object.entries(EXPECTED_QUIZ_CATEGORY_COUNTS)) {
      const actual = catCounts[cat] || 0;
      if (actual !== expected) addWarn(`quiz.json: category "${cat}" has ${actual} questions (expected ${expected} from quiz_parts)`);
      if (actual < 10) addError(`quiz.json: category "${cat}" has only ${actual} questions (need at least 10)`);
    }
    const total = quiz.questions.length;
    ansCounts.forEach((n, i) => { if (n / total < 0.15 || n / total > 0.36) addWarn(`quiz.json: answer index ${i} used ${n}/${total} times (distribution may be imbalanced)`); });
    if (quiz.questions.length !== Object.values(EXPECTED_QUIZ_CATEGORY_COUNTS).reduce((a, b) => a + b, 0)) addWarn(`quiz.json: expected 156 questions, found ${quiz.questions.length}`);
    // quiz parts
    const partDir = join(DATA, 'quiz_parts');
    if (existsSync(partDir)) {
      const names = (await readdir(partDir)).filter((n) => n.endsWith('.json')).sort();
      let partTotal = 0;
      for (const n of names) {
        try {
          const part = JSON.parse(await readFile(join(partDir, n), 'utf8'));
          const qs = part.questions || [];
          partTotal += qs.length;
          if (!Array.isArray(qs) || qs.length !== 26) addError(`quiz_parts/${n}: expected 26 questions, found ${Array.isArray(qs) ? qs.length : 0}`);
          for (const q of qs) if (!ids.has(q.id)) addError(`quiz_parts/${n}: question ${q.id} missing from merged quiz.json`);
        } catch (err) { addError(`quiz_parts/${n}: ${err.message}`); }
      }
      if (partTotal !== quiz.questions.length) addWarn(`quiz.json: ${quiz.questions.length} questions vs ${partTotal} across quiz_parts`);
      for (const p of planets) if (!names.includes(`${p.id}.json`)) addError(`quiz_parts/${p.id}.json missing`);
    } else addError('quiz_parts folder missing');
  }
}

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
const glossaryData = await readJson('glossary.json');
if (glossaryData) {
  const terms = glossaryData.terms || [];
  if (terms.length < 45) addError(`glossary.json: expected at least 45 terms, found ${terms.length}`);
  const seen = new Set();
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i];
    const w = `glossary.json/terms[${i}]`;
    if (!isNonEmptyString(t.term) || seen.has(t.term.toLowerCase())) addError(`${w}: missing/duplicate term "${t.term}"`);
    seen.add(String(t.term).toLowerCase());
    if (!isNonEmptyString(t.category) || !isNonEmptyString(t.definition) || t.definition.length < 25) addError(`${w}: category/definition missing or short`);
    if (!Array.isArray(t.related)) addError(`${w}: related must be an array`);
  }
}

// ---------------------------------------------------------------------------
// English terminology check (the English version uses "school counsellor", never "kuraattori")
// ---------------------------------------------------------------------------
const englishFiles = ['roles.json', 'planets.json', 'documentation.json', 'campaign.json', 'cosmetics.json', 'glossary.json', 'quiz.json', 'extensions.json', 'game.json', 'routes.json'];
for (const rel of englishFiles) {
  if (!existsSync(join(DATA, rel))) continue;
  const text = await readFile(join(DATA, rel), 'utf8');
  if (/kuraattori/i.test(text)) addError(`${rel}: English data must use "school counsellor" instead of "kuraattori"`);
}
for (const f of indexFiles) {
  const text = await readFile(join(DATA, 'cases', f), 'utf8');
  if (/kuraattori/i.test(text)) addError(`cases/${f}: English data must use "school counsellor" instead of "kuraattori"`);
}
if (existsSync(join(DATA, 'quiz_parts'))) {
  for (const n of await readdir(join(DATA, 'quiz_parts'))) if (n.endsWith('.json')) {
    const text = await readFile(join(DATA, 'quiz_parts', n), 'utf8');
    if (/kuraattori/i.test(text)) addError(`quiz_parts/${n}: English data must use "school counsellor" instead of "kuraattori"`);
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
const caseList = [...clientById.values()];
console.log('Social Spacellor — data validation');
console.log(`Planets: ${planets.length} | Roles: ${roles.length} | Clients: ${clientById.size} | Sessions: ${totalSessions} | Nodes: ${totalNodes} | Session options: ${totalOptions}`);
console.log(`Cosmetics: ${cosmetics.length} | Quiz questions: ${quiz && quiz.questions ? quiz.questions.length : 0} | Glossary terms: ${glossaryData && glossaryData.terms ? glossaryData.terms.length : 0}`);
const roleCounts = {};
for (const c of caseList) roleCounts[c.role] = (roleCounts[c.role] || 0) + 1;
console.log('Clients by role: ' + Object.entries(roleCounts).map(([r, n]) => `${r}=${n}`).join(', '));
const perPlanet = planets.map((p) => `${p.id}=${(clientsByPlanet.get(p.id) || []).length}`).join(', ');
console.log('Clients by planet: ' + perPlanet);
if (warnings.length) {
  console.log(`\nWARNINGS (${warnings.length}):`);
  for (const w of warnings) console.log('  ⚠ ' + w);
}
if (errors.length) {
  console.error(`\nERRORS (${errors.length}):`);
  for (const e of errors) console.error('  ✖ ' + e);
  process.exit(1);
}
console.log('\n✓ All data checks passed.');
