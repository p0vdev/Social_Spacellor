// Social Spacellor — pure game rules (v2).
// No DOM, no storage, no network. Imported by the browser app and by Node tests/validators.
// v2 adds half-hour scheduling, 30/60-minute meetings with 5/10 exchanges, per-route travel
// times, rebooking / "none of these times work" flows and client feedback. All additions are
// optional fields with fallbacks so saves made with v1 continue to load and play.

export const HIDDEN_KEYS = ['trust', 'needs', 'risk', 'motivation', 'resources'];
export const HIDDEN_DEFAULTS = { trust: 35, needs: 50, risk: 40, motivation: 40, resources: 45 };
export const MEETING_HOURS = [9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16];
export const HALF_HOUR = 0.5;
const EPS = 1e-9;
export const DEFAULT_SCORING = {
  zikiCaseworkWeight: 0.35,
  zikiDocumentationWeight: 0.35,
  documentationWrongPenalty: 0.5,
  followUpBonusThreshold: 75,
  followUpBonusZiki: 10,
  followUpReputationBonus: 1,
  borzoiCaseworkCap: 45,
  borzoiDocumentationCap: 45,
  missingTrustPenalty: -12,
  missingRiskIncrease: 8,
  missingReputationPenalty: -2
};

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(Number(n)) ? Number(n) : min));
}

export function round(n, digits = 0) {
  const p = 10 ** digits;
  return Math.round(Number(n) * p) / p;
}

export function deepClone(obj) {
  return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj));
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) >>> 0;
}

export function roundHour(h) {
  return Math.round(Number(h) * 2) / 2;
}

export function hourIndex(h) {
  return Math.round(Number(h) * 2);
}

let CORE_LOCALE = 'en';
export function setCoreLocale(lang) {
  CORE_LOCALE = lang === 'fi' ? 'fi' : 'en';
}
export function getCoreLocale() {
  return CORE_LOCALE;
}

export function formatHour(hour) {
  const h = roundHour(hour);
  return `${String(Math.floor(h)).padStart(2, '0')}:${Math.abs(h % 1) > 0.01 ? '30' : '00'}`;
}

export function formatDay(day) {
  return CORE_LOCALE === 'fi' ? `Päivä ${day}` : `Day ${day}`;
}

export function formatSlot(slot) {
  return CORE_LOCALE === 'fi' ? `${formatDay(slot.day)} klo ${formatHour(slot.hour)}` : `${formatDay(slot.day)} · ${formatHour(slot.hour)}`;
}

export function formatDuration(durationMin) {
  const m = Number(durationMin) || 30;
  if (m === 30 || m === 60) return `${m} min`;
  if (m % 60 === 0) return CORE_LOCALE === 'fi' ? `${m / 60} h` : `${m / 60} h`;
  return `${m} min`;
}

export function formatTravelHours(hours) {
  const h = Number(hours) || 0;
  if (CORE_LOCALE === 'fi') return h === 1 ? '1 tunti' : `${Number.isInteger(h) ? h : h.toFixed(1).replace('.', ',')} tuntia`;
  return h === 1 ? '1 hour' : `${Number.isInteger(h) ? h : h.toFixed(1)} hours`;
}

export function requestKey(clientId, sessionId) {
  return `${clientId}:${sessionId}`;
}

export function countCompletedSessions(state) {
  let count = 0;
  for (const perClient of Object.values(state.sessions || {})) {
    for (const rec of Object.values(perClient || {})) {
      if (rec && rec.completed) count++;
    }
  }
  return count;
}

export function compareClock(a, b) {
  if (a.day !== b.day) return a.day - b.day;
  return hourIndex(a.hour) - hourIndex(b.hour);
}

/** Add hours (in 0.5 increments) to a clock value without touching state. */
export function addClockHours(clock, hours, config) {
  const firstHour = (config && config.clock && config.clock.firstHour) ?? 9;
  const lastHour = (config && config.clock && config.clock.lastHour) ?? 17;
  const steps = Math.max(0, Math.round((Number(hours) || 0) / HALF_HOUR));
  let day = clock.day;
  let h = roundHour(clock.hour);
  for (let i = 0; i < steps; i++) {
    h = roundHour(h + HALF_HOUR);
    if (h >= lastHour - EPS) {
      h = firstHour;
      day += 1;
    }
  }
  return { day, hour: h };
}

export function normalizeSessionDuration(session, config) {
  const d = Number(session && session.durationMin);
  if (d === 30 || d === 60) return d;
  if (Number.isFinite(d) && d > 0) return d >= 75 ? 60 : 30;
  const fallback = (config && config.clock && Number(config.clock.sessionHours)) || 1;
  return fallback >= 1 ? 60 : 30;
}

/** 30-minute meeting = 5 back-and-forth exchanges; 60-minute meeting = 10. */
export function sessionTargetExchanges(durationMin) {
  return Number(durationMin) === 30 ? 5 : 10;
}

// ---------------------------------------------------------------------------
// Conditions & hidden variables
// ---------------------------------------------------------------------------

/**
 * Evaluate a condition object against a context.
 * ctx: { flags, globalFlags, hidden, global: { reputation, tension, war } }
 */
export function evaluateCondition(when, ctx = {}) {
  if (!when || typeof when !== 'object') return true;
  const flags = new Set(ctx.flags || []);
  const globalFlags = new Set(ctx.globalFlags || []);
  const hidden = ctx.hidden || {};
  const global = ctx.global || {};

  if (Array.isArray(when.flagsAll) && when.flagsAll.length) {
    if (!when.flagsAll.every((f) => flags.has(f))) return false;
  }
  if (Array.isArray(when.flagsAny) && when.flagsAny.length) {
    if (!when.flagsAny.some((f) => flags.has(f))) return false;
  }
  if (Array.isArray(when.notFlags) && when.notFlags.length) {
    if (when.notFlags.some((f) => flags.has(f))) return false;
  }
  if (Array.isArray(when.globalFlagsAll) && when.globalFlagsAll.length) {
    if (!when.globalFlagsAll.every((f) => globalFlags.has(f))) return false;
  }
  if (Array.isArray(when.globalFlagsAny) && when.globalFlagsAny.length) {
    if (!when.globalFlagsAny.some((f) => globalFlags.has(f))) return false;
  }
  if (Array.isArray(when.notGlobalFlags) && when.notGlobalFlags.length) {
    if (when.notGlobalFlags.some((f) => globalFlags.has(f))) return false;
  }
  if (typeof when.war === 'boolean') {
    if (Boolean(global.war) !== when.war) return false;
  }

  for (const key of Object.keys(when)) {
    const m = /^(min|max)([A-Z][A-Za-z]*)$/.exec(key);
    if (!m) continue;
    const limit = when[key];
    if (limit === null || limit === undefined) continue;
    const field = m[2][0].toLowerCase() + m[2].slice(1);
    let value;
    if (field === 'reputation' || field === 'tension' || field === 'war') value = global[field];
    else value = hidden[field];
    if (value === null || value === undefined) return false;
    if (m[1] === 'min' && Number(value) < Number(limit)) return false;
    if (m[1] === 'max' && Number(value) > Number(limit)) return false;
  }
  return true;
}

export function buildContext(state, client) {
  const hidden = (state.hidden && state.hidden[client.id]) || client.hidden || {};
  return {
    flags: (state.clientFlags && state.clientFlags[client.id]) || [],
    globalFlags: state.globalFlags || [],
    hidden,
    global: {
      reputation: state.reputation ?? 0,
      tension: state.tension ?? 0,
      war: Boolean(state.war && state.war.active)
    }
  };
}

export function ensureClientState(state, client) {
  if (!state.hidden) state.hidden = {};
  if (!state.clientFlags) state.clientFlags = {};
  const base = { ...HIDDEN_DEFAULTS, ...(client.hidden || {}) };
  state.hidden[client.id] = { ...base, ...(state.hidden[client.id] || {}) };
  for (const k of HIDDEN_KEYS) {
    state.hidden[client.id][k] = clamp(state.hidden[client.id][k], 0, 100);
  }
  if (!Array.isArray(state.clientFlags[client.id])) state.clientFlags[client.id] = [];
  return state.hidden[client.id];
}

export function addClientFlags(state, clientId, flags) {
  if (!Array.isArray(flags) || !flags.length) return;
  if (!state.clientFlags[clientId]) state.clientFlags[clientId] = [];
  for (const f of flags) {
    if (!state.clientFlags[clientId].includes(f)) state.clientFlags[clientId].push(f);
  }
}

export function addGlobalFlags(state, flags) {
  if (!Array.isArray(flags) || !flags.length) return;
  if (!Array.isArray(state.globalFlags)) state.globalFlags = [];
  for (const f of flags) {
    if (!state.globalFlags.includes(f)) state.globalFlags.push(f);
  }
}

/**
 * Apply option effects to state. Hidden/clamped fields are rounded.
 * Effects.ziki is added immediately; option ziki is tracked separately for debrief.
 */
export function applyEffects(state, client, effects = {}, scale = 1) {
  const applied = { hidden: {}, reputation: 0, tension: 0, ziki: 0 };
  if (!effects || typeof effects !== 'object') return applied;
  if (client) {
    const h = ensureClientState(state, client);
    for (const key of HIDDEN_KEYS) {
      if (effects[key] === undefined || effects[key] === null) continue;
      const before = h[key];
      const delta = Math.round(Number(effects[key]) * scale);
      h[key] = clamp(before + delta, 0, 100);
      applied.hidden[key] = h[key] - before;
    }
  }
  if (effects.reputation) {
    const before = state.reputation ?? 0;
    const delta = Math.round(Number(effects.reputation) * scale);
    state.reputation = clamp(before + delta, 0, 100);
    applied.reputation = state.reputation - before;
  }
  if (effects.tension) {
    const before = state.tension ?? 0;
    const delta = Math.round(Number(effects.tension) * scale);
    state.tension = clamp(before + delta, 0, 100);
    applied.tension = state.tension - before;
  }
  if (effects.ziki) {
    const delta = Math.max(0, Math.round(Number(effects.ziki) * scale));
    state.ziki = Math.max(0, (state.ziki ?? 0) + delta);
    applied.ziki = delta;
  }
  return applied;
}

// ---------------------------------------------------------------------------
// Dialogue engine (base script + adaptive extension modules for 5 / 10 exchanges)
// ---------------------------------------------------------------------------

export function resolveNodeText(node, ctx) {
  if (!node) return '';
  if (Array.isArray(node.textVariants)) {
    for (const variant of node.textVariants) {
      if (evaluateCondition(variant.when, ctx)) return variant.text;
    }
  }
  return node.text || '';
}

export function visibleOptions(node, ctx) {
  if (!node || !Array.isArray(node.options)) return [];
  const visible = [];
  node.options.forEach((option, originalIndex) => {
    if (evaluateCondition(option.when, ctx)) visible.push({ option, originalIndex, visibleIndex: visible.length });
  });
  if (!visible.length && node.options.length) {
    node.options.forEach((option, originalIndex) => visible.push({ option, originalIndex, visibleIndex: originalIndex, fallback: true }));
  }
  return visible;
}

export function resolveStartNode(client, session, ctx = null) {
  if (Array.isArray(session.startVariants)) {
    for (const variant of session.startVariants) {
      if (evaluateCondition(variant.when, ctx || {})) {
        if (variant.node && session.nodes && session.nodes[variant.node]) return variant.node;
      }
    }
  }
  return session.start;
}

export function getDialogueNode(session, live) {
  if (!live || !live.nodeId) return null;
  if (session && session.nodes && session.nodes[live.nodeId]) return session.nodes[live.nodeId];
  if (live.extensionQueue && live.extensionQueue.length) {
    const ext = live.extensionQueue.find((n) => n.id === live.nodeId);
    if (ext) return ext;
  }
  return null;
}

function extensionValues(client) {
  const s = (client && client.situation) || {};
  return {
    wish: (s.wishes && s.wishes[0]) || 'the change you want',
    need: (s.serviceNeeds && s.serviceNeeds[0]) || 'the support you need',
    strength: (s.strengths && s.strengths[0]) || 'your strengths',
    risk: (s.riskFactors && s.riskFactors[0]) || 'the worries we named',
    resource: (s.protectiveFactors && s.protectiveFactors[0]) || 'the people around you',
    help: (s.protectiveFactors && s.protectiveFactors[1]) || (s.strengths && s.strengths[1]) || 'the support that already exists',
    stage: s.developmentalStage || 'this stage of life'
  };
}

function fillPlaceholders(text, values) {
  return String(text || '').replace(/\{(\w+)\}/g, (m, key) => (values[key] !== undefined && values[key] !== null ? String(values[key]) : m));
}

/** Build the extra decision nodes needed to bring a meeting to 5 (30 min) or 10 (60 min) exchanges. */
export function buildExtensionQueue(client, session, durationMin, modules = null) {
  if (!Array.isArray(modules) || !modules.length) return [];
  const target = sessionTargetExchanges(durationMin);
  const values = extensionValues(client);
  const seed = hashString(`${client.id}:${session.id}:${durationMin}`);
  const queue = [];
  // Enough modules to reach target even if base has only 1 decision node, capped to available modules.
  for (let i = 0; i < target; i++) {
    const mod = modules[(seed + i) % modules.length];
    if (!mod || !Array.isArray(mod.options)) continue;
    queue.push({
      id: `__ext_${mod.id}_${i}`,
      ext: true,
      speaker: 'client',
      text: fillPlaceholders(mod.text, values),
      options: mod.options.map((o) => ({
        ...o,
        text: fillPlaceholders(o.text, values),
        next: '__EXT_NEXT__'
      }))
    });
  }
  return queue;
}

export function startDialogue(state, client, session, { durationMin = null, extensions = null } = {}) {
  const ctx = buildContext(state, client);
  const nodeId = resolveStartNode(client, session, ctx);
  const node = session.nodes[nodeId];
  const hasDuration = durationMin === 30 || durationMin === 60;
  const live = {
    clientId: client.id,
    sessionId: session.id,
    nodeId,
    transcript: [
      {
        type: 'node',
        nodeId,
        speaker: node ? node.speaker : 'narrator',
        text: node ? resolveNodeText(node, ctx) : ''
      }
    ],
    choices: [],
    rawScore: 0,
    minPossible: 0,
    maxPossible: 0,
    decisionCount: 0,
    optionZiki: 0,
    flagsSet: [],
    ended: !node || Boolean(node.end),
    atEnd: !node || Boolean(node.end),
    skipped: false,
    durationMin: hasDuration ? durationMin : null,
    targetExchanges: hasDuration ? sessionTargetExchanges(durationMin) : null,
    extensionQueue: hasDuration ? buildExtensionQueue(client, session, durationMin, extensions) : [],
    nextExtensionIndex: 0,
    pendingClosingNodeId: null
  };
  return live;
}

function pushTranscriptNode(live, node, ctx) {
  live.transcript.push({ type: 'node', nodeId: node.id || live.nodeId, speaker: node.speaker || 'client', text: resolveNodeText(node, ctx) });
}

export function stepDialogue(state, client, session, live, visibleIndex, { scale = 1 } = {}) {
  if (!live || live.ended) return { ok: false, error: 'ended' };
  const node = getDialogueNode(session, live);
  if (!node || node.end || !Array.isArray(node.options)) return { ok: false, error: 'no_options' };
  const ctx = buildContext(state, client);
  const visible = visibleOptions(node, ctx);
  const picked = visible[visibleIndex];
  if (!picked) return { ok: false, error: 'invalid_option' };
  const option = picked.option;

  const nodeScores = node.options.map((o) => Number(o.score) || 0);
  live.minPossible += Math.min(...nodeScores);
  live.maxPossible += Math.max(...nodeScores);
  live.rawScore += Number(option.score) || 0;
  live.decisionCount += 1;

  const applied = applyEffects(state, client, option.effects || {}, scale);
  const flags = Array.isArray(option.setFlags) ? option.setFlags : [];
  addClientFlags(state, client.id, flags);
  for (const f of flags) if (!live.flagsSet.includes(f)) live.flagsSet.push(f);
  const gflags = [...(Array.isArray(option.globalFlags) ? option.globalFlags : []), ...(Array.isArray(option.setGlobalFlags) ? option.setGlobalFlags : [])];
  addGlobalFlags(state, gflags);

  const choice = {
    node: live.nodeId,
    option: picked.originalIndex,
    text: option.text,
    score: Number(option.score) || 0,
    quality: option.quality || 'mixed',
    method: option.method || '',
    feedback: option.feedback || '',
    next: option.next || 'END',
    effectsApplied: applied,
    scale,
    flags
  };
  live.choices.push(choice);
  live.optionZiki += applied.ziki || 0;
  live.transcript.push({ type: 'choice', speaker: 'player', text: option.text });

  const target = Number.isFinite(live.targetExchanges) ? live.targetExchanges : Infinity;
  const queue = Array.isArray(live.extensionQueue) ? live.extensionQueue : [];
  if (!Number.isFinite(live.nextExtensionIndex)) live.nextExtensionIndex = 0;

  const routeToExtension = () => {
    const ext = queue[live.nextExtensionIndex];
    if (!ext) return false;
    live.nextExtensionIndex += 1;
    live.nodeId = ext.id;
    const extCtx = buildContext(state, client);
    live.transcript.push({ type: 'node', nodeId: ext.id, speaker: ext.speaker || 'client', text: resolveNodeText(ext, extCtx) });
    live.atEnd = false;
    live.ended = false;
    return true;
  };
  const enterTerminal = (nid, nextNode) => {
    live.nodeId = nid;
    const closeCtx = buildContext(state, client);
    live.transcript.push({ type: 'node', nodeId: nid, speaker: nextNode.speaker || 'client', text: resolveNodeText(nextNode, closeCtx) });
    live.atEnd = true;
    live.ended = false;
  };

  const nextId = option.next || 'END';
  if (nextId === '__EXT_NEXT__') {
    if (live.decisionCount < target && routeToExtension()) {
      // entered next extension node
    } else if (live.pendingClosingNodeId && session.nodes[live.pendingClosingNodeId]) {
      enterTerminal(live.pendingClosingNodeId, session.nodes[live.pendingClosingNodeId]);
    } else {
      live.nodeId = null;
      live.ended = true;
      live.atEnd = true;
    }
  } else if (nextId === 'END') {
    if (live.decisionCount < target && routeToExtension()) {
      // remember a closing line if the session has a terminal end node
      if (!live.pendingClosingNodeId && session.nodes && session.nodes.end) live.pendingClosingNodeId = 'end';
    } else {
      live.nodeId = null;
      live.ended = true;
      live.atEnd = true;
    }
  } else if (nextId === '__EXT__') {
    // reserved
  } else {
    const nextNode = (session.nodes && session.nodes[nextId]) || queue.find((n) => n.id === nextId);
    if (!nextNode) {
      live.nodeId = null;
      live.ended = true;
      live.atEnd = true;
    } else if (nextNode.end) {
      if (live.decisionCount < target && routeToExtension()) {
        live.pendingClosingNodeId = nextId;
      } else {
        enterTerminal(nextId, nextNode);
      }
    } else {
      live.nodeId = nextId;
      const nextCtx = buildContext(state, client);
      live.transcript.push({ type: 'node', nodeId: nextId, speaker: nextNode.speaker, text: resolveNodeText(nextNode, nextCtx) });
      live.atEnd = Boolean(nextNode.end);
      live.ended = false;
    }
  }
  return {
    ok: true,
    option,
    choice,
    applied,
    nextNodeId: live.nodeId,
    ended: Boolean(live.ended),
    atEnd: Boolean(live.atEnd)
  };
}

function autoPickPosition(visible) {
  let bestPos = 0;
  let bestScore = -Infinity;
  visible.forEach((v, pos) => {
    const s = Number(v.option.score) || 0;
    if (s > bestScore) { bestScore = s; bestPos = pos; }
  });
  return bestPos;
}

/** Let the borzoi pick the strongest visible option at each step. Effects are applied at reduced scale. */
export function autoResolveDialogue(state, client, session, { scale = 0.5, durationMin = null, extensions = null } = {}) {
  const live = startDialogue(state, client, session, { durationMin, extensions });
  return autoCompleteDialogue(state, client, session, live, { scale });
}

/** Continue a live dialogue automatically (borzoi): pick the strongest visible option at each remaining step. */
export function autoCompleteDialogue(state, client, session, live, { scale = 0.5 } = {}) {
  if (!live) return autoResolveDialogue(state, client, session, { scale });
  live.skipped = true;
  let guard = 0;
  while (guard++ < 64) {
    if (live.ended) break;
    const node = getDialogueNode(session, live);
    if (!node || node.end || !Array.isArray(node.options)) {
      live.atEnd = true;
      break;
    }
    const visible = visibleOptions(node, buildContext(state, client));
    if (!visible.length) { live.atEnd = true; break; }
    const bestPos = autoPickPosition(visible);
    const res = stepDialogue(state, client, session, live, bestPos, { scale });
    if (!res.ok) break;
    if (res.ended) break;
    const nextNode = getDialogueNode(session, live);
    if (!nextNode || nextNode.end) { live.atEnd = true; break; }
    if (live.targetExchanges && live.decisionCount >= live.targetExchanges) { live.atEnd = true; break; }
  }
  if (!live.ended && live.nodeId) {
    const endNode = getDialogueNode(session, live);
    live.atEnd = Boolean(endNode && endNode.end) || (live.targetExchanges && live.decisionCount >= live.targetExchanges && !live.nodeId);
  }
  return live;
}

/** Score a finished (or ended-at-terminal) dialogue. */
export function scoreDialogue(session, live, { skipped = false, cap = 45 } = {}) {
  const rawScore = Number(live && live.rawScore) || 0;
  const minPossible = Number(live && live.minPossible) || 0;
  const maxPossible = Number(live && live.maxPossible) || 0;
  let pct;
  if (maxPossible <= minPossible) pct = 60;
  else pct = Math.round(clamp(((rawScore - minPossible) / (maxPossible - minPossible)) * 100, 0, 100));
  const wasSkipped = Boolean(skipped || (live && live.skipped));
  const capApplied = wasSkipped && pct > cap;
  if (wasSkipped) pct = Math.min(pct, cap);
  return { caseworkPct: clamp(pct, 0, 100), rawScore, minPossible, maxPossible, skipped: wasSkipped, capApplied };
}

export function gradeOutcome(caseworkPct) {
  if (caseworkPct >= 70) return 'strong';
  if (caseworkPct >= 40) return 'mixed';
  return 'poor';
}

/** Client feedback shown BEFORE the record is written: a short quote plus key themes the client mentioned. */
export function buildClientFeedback(client, session, live, { config = null } = {}) {
  const casework = scoreDialogue(session, live, { skipped: Boolean(live && live.skipped), cap: config?.scoring?.borzoiCaseworkCap ?? 45 });
  const outcome = gradeOutcome(casework.caseworkPct);
  const s = client.situation || {};
  const expected = expectedPicksFromSession(session);
  // Pick up to four hints spread across the three sections, preferring different categories.
  const hints = [];
  const seenCat = new Set();
  for (const section of ['bio', 'psych', 'social']) {
    const pick = expected.find((e) => e.sectionId === section && !seenCat.has(`${e.sectionId}:${e.categoryId}`));
    if (pick) { hints.push({ id: pick.id, section: pick.sectionId, category: pick.categoryId }); seenCat.add(`${pick.sectionId}:${pick.categoryId}`); }
  }
  for (const pick of expected) {
    if (hints.length >= 4) break;
    if (!hints.some((h) => h.id === pick.id)) hints.push({ id: pick.id, section: pick.sectionId, category: pick.categoryId });
  }
  return {
    outcome,
    caseworkPct: casework.caseworkPct,
    key: `feedback.${outcome}`,
    params: {
      wish: (s.wishes && s.wishes[0]) || 'what matters to me',
      need: (s.serviceNeeds && s.serviceNeeds[0]) || 'the support I need',
      strength: (s.strengths && s.strengths[0]) || 'my strengths'
    },
    hints
  };
}

// ---------------------------------------------------------------------------
// Documentation paper scoring
// ---------------------------------------------------------------------------

export function buildDocIndex(bank) {
  const index = {};
  const sections = [];
  for (const [sectionId, section] of Object.entries(bank.sections || {})) {
    sections.push({ id: sectionId, label: section.label, hint: section.hint || '' });
    index[sectionId] = {};
    for (const category of bank.categories || []) {
      const options = (section.options && section.options[category.id]) || [];
      index[sectionId][category.id] = options;
      for (const opt of options) {
        index[opt.id] = { id: opt.id, label: opt.label, section: sectionId, sectionLabel: section.label, category: category.id, categoryLabel: category.label };
      }
    }
  }
  return { index, sections };
}

export function emptyPicked(bank) {
  const picked = {};
  for (const sectionId of Object.keys(bank.sections || {})) {
    picked[sectionId] = {};
    for (const category of bank.categories || []) picked[sectionId][category.id] = [];
  }
  return picked;
}

export function normalizePicked(picked, bank) {
  const clean = emptyPicked(bank);
  if (!picked || typeof picked !== 'object') return clean;
  for (const sectionId of Object.keys(clean)) {
    for (const category of bank.categories || []) {
      const arr = picked[sectionId] && Array.isArray(picked[sectionId][category.id]) ? picked[sectionId][category.id] : [];
      clean[sectionId][category.id] = [...new Set(arr.filter((x) => typeof x === 'string'))];
    }
  }
  return clean;
}

export function expectedPicksFromSession(session) {
  const out = [];
  const doc = session && session.documentation;
  if (!doc || typeof doc !== 'object') return out;
  for (const [sectionId, sectionVal] of Object.entries(doc)) {
    if (!sectionVal || typeof sectionVal !== 'object') continue;
    for (const [categoryId, ids] of Object.entries(sectionVal)) {
      if (!Array.isArray(ids)) continue;
      for (const id of ids) if (typeof id === 'string') out.push({ id, sectionId, categoryId });
    }
  }
  return out;
}

export function selectedPickedIds(picked, bank) {
  const clean = normalizePicked(picked, bank);
  const ids = [];
  for (const sectionId of Object.keys(clean)) {
    for (const category of bank.categories || []) ids.push(...clean[sectionId][category.id]);
  }
  return [...new Set(ids)];
}

export function scoreDocumentation(session, picked, bank, { wrongPenalty = 0.5, skipped = false, cap = 45 } = {}) {
  const { index } = buildDocIndex(bank);
  const expected = expectedPicksFromSession(session).filter((e) => index[e.id]);
  const expectedIds = new Set(expected.map((e) => e.id));
  const selectedRaw = selectedPickedIds(picked, bank).filter((id) => index[id]);
  const selected = new Set(selectedRaw);
  const correct = new Set([...selected].filter((id) => expectedIds.has(id)));
  const wrong = new Set([...selected].filter((id) => !expectedIds.has(id)));
  const missed = new Set([...expectedIds].filter((id) => !selected.has(id)));
  const expectedTotal = expectedIds.size;
  const rawFraction = expectedTotal ? clamp((correct.size - wrongPenalty * wrong.size) / expectedTotal, 0, 1) : 0;
  let pct = Math.round(rawFraction * 100);
  const capApplied = Boolean(skipped) && pct > cap;
  if (skipped) pct = Math.min(pct, cap);
  pct = clamp(pct, 0, 100);

  const sections = [];
  const clean = normalizePicked(picked, bank);
  for (const [sectionId, section] of Object.entries(bank.sections || {})) {
    for (const category of bank.categories || []) {
      const expIds = (session.documentation && session.documentation[sectionId] && Array.isArray(session.documentation[sectionId][category.id]) ? session.documentation[sectionId][category.id] : []).filter((id) => expectedIds.has(id) && index[id]);
      const selIds = clean[sectionId][category.id].filter((id) => index[id]);
      const c = expIds.filter((id) => selected.has(id));
      const m = expIds.filter((id) => !selected.has(id));
      const w = selIds.filter((id) => !expectedIds.has(id));
      if (!expIds.length && !selIds.length) continue;
      sections.push({
        sectionId,
        sectionLabel: section.label,
        categoryId: category.id,
        categoryLabel: category.label,
        correct: [...new Set(c)].map((id) => ({ id, label: index[id].label })),
        missed: [...new Set(m)].map((id) => ({ id, label: index[id].label })),
        wrong: [...new Set(w)].map((id) => ({ id, label: index[id].label }))
      });
    }
  }

  const lines = [];
  if (expectedTotal) {
    lines.push(`Matched ${correct.size} of ${expectedTotal} key notes${wrong.size ? `, with ${wrong.size} less-supported note${wrong.size === 1 ? '' : 's'}` : ''}.`);
  }
  const missingAll = [...missed].map((id) => index[id].label);
  if (missingAll.length) lines.push(`Not yet recorded: ${missingAll.slice(0, 10).join('; ')}${missingAll.length > 10 ? '; …' : ''}.`);
  const wrongAll = [...wrong].map((id) => index[id].label);
  if (wrongAll.length) lines.push(`Less-supported picks (worth checking against the dialogue): ${wrongAll.slice(0, 8).join('; ')}${wrongAll.length > 8 ? '; …' : ''}.`);
  if (!expectedTotal) lines.push('No documentation targets were defined for this session.');

  return {
    documentationPct: pct,
    rawPct: Math.round(rawFraction * 100),
    correct: correct.size,
    wrong: wrong.size,
    missed: missed.size,
    expectedTotal,
    selectedTotal: selected.size,
    sections,
    correctIds: [...correct],
    missedIds: [...missed],
    wrongIds: [...wrong],
    feedback: (session.documentation && session.documentation.feedback) || '',
    lines,
    skipped: Boolean(skipped),
    capApplied
  };
}

/** Fill roughly 60% of expected picks, spread across every section/category that has targets. */
export function autoFillDocumentation(session, bank, fraction = 0.6) {
  const picked = emptyPicked(bank);
  const { index } = buildDocIndex(bank);
  const expected = expectedPicksFromSession(session).filter((e) => index[e.id]);
  const grouped = new Map();
  for (const e of expected) {
    const key = `${e.sectionId}:${e.categoryId}`;
    if (!grouped.has(key)) grouped.set(key, { sectionId: e.sectionId, categoryId: e.categoryId, ids: [] });
    grouped.get(key).ids.push(e.id);
  }
  for (const group of grouped.values()) {
    const take = Math.max(1, Math.round(group.ids.length * fraction));
    for (const id of group.ids.slice(0, take)) picked[group.sectionId][group.categoryId].push(id);
  }
  return picked;
}

// ---------------------------------------------------------------------------
// Rewards
// ---------------------------------------------------------------------------

export function computeSessionRewards({ caseworkPct, documentationPct, skipped = false, optionZiki = 0, config }) {
  const sc = { ...DEFAULT_SCORING, ...((config && config.scoring) || {}) };
  const baseCasework = Math.round(clamp(caseworkPct || 0, 0, 100) * sc.zikiCaseworkWeight);
  const baseDocumentation = Math.round(clamp(documentationPct || 0, 0, 100) * sc.zikiDocumentationWeight);
  const followUpBonus = !skipped && documentationPct >= sc.followUpBonusThreshold ? sc.followUpBonusZiki : 0;
  const opt = Math.max(0, Math.round(optionZiki || 0));
  return { baseCasework, baseDocumentation, followUpBonus, optionZiki: opt, total: baseCasework + baseDocumentation + followUpBonus + opt };
}

// ---------------------------------------------------------------------------
// Inbox & requests / scheduling
// ---------------------------------------------------------------------------

/**
 * Add an inbox message. New messages carry `template` + `params` so the UI can render them
 * in the active language; `from/subject/body` remain populated as an English fallback.
 */
export function addInbox(state, message) {
  if (!Array.isArray(state.inbox)) state.inbox = [];
  if (!state.nextMsgId) state.nextMsgId = 1;
  const entry = {
    id: `msg_${state.nextMsgId++}`,
    day: state.clock ? state.clock.day : 1,
    hour: state.clock ? state.clock.hour : 9,
    read: false,
    ...message
  };
  if (!entry.from) entry.from = 'Spacellor Device';
  if (!entry.subject) entry.subject = 'Notification';
  if (!entry.body) entry.body = '';
  state.inbox.unshift(entry);
  return entry;
}

function isSlotPast(slot, clock) {
  if (slot.day < clock.day) return true;
  if (slot.day === clock.day && hourIndex(slot.hour) <= hourIndex(clock.hour)) return true;
  return false;
}

export function slotFitsDuration(slot, durationMin, config) {
  const lastHour = (config && config.clock && config.clock.lastHour) ?? 17;
  const dur = Number(durationMin) === 60 ? 60 : 30;
  return roundHour(Number(slot.hour) + dur / 60) <= lastHour + EPS;
}

export function generateOffers(state, client, session, meetingHours = MEETING_HOURS, baseDay = null, missedCount = 0, revision = 0) {
  const hours = Array.isArray(meetingHours) && meetingHours.length ? meetingHours.map(roundHour) : MEETING_HOURS;
  const day = baseDay === null || baseDay === undefined ? state.clock.day : baseDay;
  const miss = missedCount ?? 0;
  const rev = revision ?? 0;
  const seed = hashString(`${client.id}:${session.id}:${day}:${miss}:${rev}`);
  const offers = [];
  for (let i = 0; i < 3; i++) {
    const d = day + 1 + i;
    const hour = hours[(seed + i * 3 + i * i) % hours.length];
    offers.push({ day: d, hour: roundHour(hour) });
  }
  return offers;
}

export function sessionPrerequisitesMet(state, client, session) {
  const rec = state.sessions && state.sessions[client.id] && state.sessions[client.id][session.id];
  if (rec && rec.completed) return false;
  const req = session.requires || {};
  if (req.session) {
    const prev = state.sessions && state.sessions[client.id] && state.sessions[client.id][req.session];
    if (!prev || !prev.completed) return false;
  }
  const ctx = buildContext(state, client);
  const { session: _ignored, ...cond } = req;
  return evaluateCondition(cond, ctx);
}

/**
 * Create pending requests (and inbox messages) for every eligible session of active clients.
 * Newly unlocked sessions and newly activated clients are picked up here.
 */
export function ensureRequests(state, clients, config, { silent = false } = {}) {
  if (!state.requests) state.requests = {};
  const active = new Set(state.activeClients || []);
  const created = [];
  const hours = (config && config.clock && config.clock.meetingHours) || MEETING_HOURS;
  for (const client of clients) {
    if (!active.has(client.id)) continue;
    ensureClientState(state, client);
    for (const session of client.sessions || []) {
      const key = requestKey(client.id, session.id);
      if (state.requests[key]) continue;
      if (!sessionPrerequisitesMet(state, client, session)) continue;
      const offered = generateOffers(state, client, session, hours, state.clock.day, 0, 0);
      const req = {
        clientId: client.id,
        sessionId: session.id,
        status: 'pending',
        offered,
        booked: null,
        createdDay: state.clock.day,
        missedCount: 0,
        durationMin: null,
        awaitingNewTimes: false,
        reofferAt: null,
        offersRevision: 0,
        custom: false
      };
      state.requests[key] = req;
      created.push(key);
      if (!silent) {
        addInbox(state, {
          from: client.name,
          subject: `Appointment request: ${session.title}`,
          body: session.requestMessage || 'Could we find a time to meet?',
          kind: 'request',
          clientId: client.id,
          sessionId: session.id,
          requestKey: key,
          template: 'inbox.request',
          params: { clientId: client.id, sessionId: session.id, title: session.title, message: session.requestMessage || '', slots: offered }
        });
      }
    }
  }
  return created;
}

/** Activate one more eligible client per planet for each unlock wave reached. */
export function applyUnlockWave(state, clients, planets, unlockEvery = 2) {
  if (!Array.isArray(state.activeClients)) state.activeClients = [];
  const completed = countCompletedSessions(state);
  const every = Math.max(1, Number(unlockEvery) || 2);
  const wave = 1 + Math.floor(completed / every);
  const enabled = new Set((state.settings && state.settings.roles) || []);
  const active = new Set(state.activeClients);
  const newClients = [];
  for (const planet of planets || []) {
    const planetClients = clients.filter((c) => c.planetId === planet.id);
    const activeEnabled = planetClients.filter((c) => active.has(c.id) && enabled.has(c.role)).length;
    let need = Math.max(0, wave - activeEnabled);
    for (const c of planetClients) {
      if (need <= 0) break;
      if (!enabled.has(c.role)) continue;
      if (active.has(c.id)) continue;
      active.add(c.id);
      state.activeClients.push(c.id);
      ensureClientState(state, c);
      newClients.push(c.id);
      need--;
    }
  }
  return newClients;
}

/**
 * Book an offered slot. Optional durationMin (30 or 60) is stored on the request.
 * config is optional for backwards compatibility; when supplied, 60-minute slots that would
 * run past the working day are rejected.
 */
export function bookRequest(state, key, slot, durationMin = null, config = null) {
  const req = state.requests && state.requests[key];
  if (!req) return { ok: false, reason: 'no_request', message: 'That request no longer exists.' };
  if (req.status !== 'pending') return { ok: false, reason: 'not_pending', message: 'This request has already been booked or handled.' };
  if (req.awaitingNewTimes) return { ok: false, reason: 'awaiting_times', message: 'The client is sending more times a little later.' };
  const match = (req.offered || []).find((s) => s.day === slot.day && hourIndex(s.hour) === hourIndex(slot.hour));
  if (!match) return { ok: false, reason: 'slot_not_offered', message: 'That time is not one of the offered slots.' };
  if (isSlotPast(match, state.clock)) return { ok: false, reason: 'slot_in_past', message: 'That time has already passed. New slots will be offered shortly.' };
  let dur = durationMin === 30 || durationMin === 60 ? durationMin : (req.durationMin === 30 || req.durationMin === 60 ? req.durationMin : null);
  if (dur && config && !slotFitsDuration(match, dur, config)) {
    return { ok: false, reason: 'duration_does_not_fit', message: 'A 60-minute meeting would run past the end of the working day at that time. Pick another slot or choose 30 minutes.' };
  }
  req.status = 'booked';
  req.booked = { day: match.day, hour: roundHour(match.hour) };
  if (dur) req.durationMin = dur;
  const conflicts = bookedConflicts(state, key, req.booked);
  return { ok: true, request: req, slot: req.booked, conflicts };
}

function bookedConflicts(state, excludeKey, slot) {
  return Object.entries(state.requests || {})
    .filter(([k, r]) => k !== excludeKey && r.status === 'booked' && r.booked && r.booked.day === slot.day && hourIndex(r.booked.hour) === hourIndex(slot.hour))
    .map(([k]) => k);
}

/** Rebook a booked request to a different offered slot without a penalty. */
export function rebookRequest(state, key, newSlot, durationMin = null, config = null) {
  const req = state.requests && state.requests[key];
  if (!req) return { ok: false, reason: 'no_request', message: 'That request no longer exists.' };
  if (req.status !== 'booked') return { ok: false, reason: 'not_booked', message: 'Only a booked appointment can be rebooked.' };
  const match = (req.offered || []).find((s) => s.day === newSlot.day && hourIndex(s.hour) === hourIndex(newSlot.hour));
  if (!match) return { ok: false, reason: 'slot_not_offered', message: 'Choose one of the times offered for this request.' };
  if (isSlotPast(match, state.clock)) return { ok: false, reason: 'slot_in_past', message: 'That time has already passed.' };
  if (req.booked && req.booked.day === match.day && hourIndex(req.booked.hour) === hourIndex(match.hour)) {
    return { ok: false, reason: 'same_slot', message: 'That is already the booked time.' };
  }
  const dur = durationMin === 30 || durationMin === 60 ? durationMin : (req.durationMin === 30 || req.durationMin === 60 ? req.durationMin : null);
  if (dur && config && !slotFitsDuration(match, dur, config)) {
    return { ok: false, reason: 'duration_does_not_fit', message: 'That time is too late for a 60-minute meeting.' };
  }
  req.booked = { day: match.day, hour: roundHour(match.hour) };
  if (dur) req.durationMin = dur;
  return { ok: true, request: req, slot: req.booked, conflicts: bookedConflicts(state, key, req.booked) };
}

/** Client accepts one of the player's own proposed times (first valid proposal, sorted). */
export function proposeCustomTimes(state, key, slots, durationMin = null, config = null, clients = []) {
  const req = state.requests && state.requests[key];
  if (!req) return { ok: false, reason: 'no_request', message: 'That request no longer exists.' };
  if (req.status !== 'pending') return { ok: false, reason: 'not_pending', message: 'This request has already been booked or handled.' };
  if (req.awaitingNewTimes) return { ok: false, reason: 'awaiting_times', message: 'The client is sending more times a little later.' };
  const firstHour = (config && config.clock && config.clock.firstHour) ?? 9;
  const lastHour = (config && config.clock && config.clock.lastHour) ?? 17;
  const dur = durationMin === 60 ? 60 : 30;
  const clean = [];
  const seen = new Set();
  for (const raw of Array.isArray(slots) ? slots : []) {
    if (!raw || !Number.isFinite(Number(raw.day)) || !Number.isFinite(Number(raw.hour))) continue;
    const slot = { day: Math.round(Number(raw.day)), hour: roundHour(raw.hour) };
    const k = `${slot.day}:${hourIndex(slot.hour)}`;
    if (seen.has(k)) continue;
    if (slot.hour < firstHour - EPS || slot.hour >= lastHour - EPS) continue;
    if (Math.abs(slot.hour * 2 - Math.round(slot.hour * 2)) > 0.01) continue;
    if (isSlotPast(slot, state.clock)) continue;
    if (!slotFitsDuration(slot, dur, config)) continue;
    seen.add(k);
    clean.push(slot);
  }
  if (!clean.length) return { ok: false, reason: 'no_valid_proposal', message: 'None of the proposed times is workable. Choose a future time within the working day (09:00–17:00).' };
  clean.sort(compareClock);
  const accepted = clean[0];
  req.status = 'booked';
  req.booked = accepted;
  req.durationMin = dur;
  req.custom = true;
  const conflicts = bookedConflicts(state, key, accepted);
  const client = (clients || []).find((c) => c.id === req.clientId);
  const session = client && (client.sessions || []).find((s) => s.id === req.sessionId);
  addInbox(state, {
    from: (client && client.name) || 'Client',
    subject: `Confirmed: ${(session && session.title) || 'meeting'}`,
    body: `That time works for me! See you on ${formatSlot(accepted)}.`,
    kind: 'request',
    clientId: req.clientId,
    sessionId: req.sessionId,
    requestKey: key,
    template: 'inbox.customAccepted',
    params: { clientId: req.clientId, sessionId: req.sessionId, title: (session && session.title) || '', slot: accepted }
  });
  return { ok: true, request: req, slot: accepted, conflicts, accepted };
}

/** Ask the client to send more times "a little later" (arrives after 1 hour). */
export function askForMoreTimes(state, key, config, clients = []) {
  const req = state.requests && state.requests[key];
  if (!req) return { ok: false, reason: 'no_request', message: 'That request no longer exists.' };
  if (req.status !== 'pending') return { ok: false, reason: 'not_pending', message: 'Only a pending request can get new times.' };
  if (req.awaitingNewTimes) return { ok: false, reason: 'already_waiting', message: 'The client is already preparing more times.' };
  req.awaitingNewTimes = true;
  req.reofferAt = addClockHours(state.clock, 1, config);
  const client = (clients || []).find((c) => c.id === req.clientId);
  const session = client && (client.sessions || []).find((s) => s.id === req.sessionId);
  addInbox(state, {
    from: (client && client.name) || 'Client',
    subject: `More times later: ${(session && session.title) || 'meeting'}`,
    body: `Of course — I will check my schedule and send you a few more times a little later. (Expected around ${formatSlot(req.reofferAt)}.)`,
    kind: 'request',
    clientId: req.clientId,
    sessionId: req.sessionId,
    requestKey: key,
    template: 'inbox.moreTimesAck',
    params: { clientId: req.clientId, sessionId: req.sessionId, title: (session && session.title) || '', when: req.reofferAt }
  });
  return { ok: true, request: req, reofferAt: req.reofferAt };
}

function processDueReoffers(state, clients, config) {
  const hours = (config && config.clock && config.clock.meetingHours) || MEETING_HOURS;
  const refreshed = [];
  for (const [key, req] of Object.entries(state.requests || {})) {
    if (req.status !== 'pending' || !req.awaitingNewTimes || !req.reofferAt) continue;
    if (compareClock(req.reofferAt, state.clock) > 0) continue;
    const client = (clients || []).find((c) => c.id === req.clientId);
    const session = client && (client.sessions || []).find((s) => s.id === req.sessionId);
    req.awaitingNewTimes = false;
    req.reofferAt = null;
    req.offersRevision = (req.offersRevision || 0) + 1;
    if (client && session) {
      req.offered = generateOffers(state, client, session, hours, state.clock.day, req.missedCount || 0, req.offersRevision);
      addInbox(state, {
        from: client.name,
        subject: `More appointment times: ${session.title}`,
        body: `Here are some more times that work for me: ${req.offered.map(formatSlot).join('; ')}. Let me know which one suits you.`,
        kind: 'request',
        clientId: req.clientId,
        sessionId: req.sessionId,
        requestKey: key,
        template: 'inbox.moreTimes',
        params: { clientId: req.clientId, sessionId: req.sessionId, title: session.title, slots: req.offered }
      });
      refreshed.push(key);
    }
  }
  return refreshed;
}

export function refreshPendingOffers(state, clients, config) {
  if (!state.requests) return 0;
  const hours = (config && config.clock && config.clock.meetingHours) || MEETING_HOURS;
  const clientById = new Map((clients || []).map((c) => [c.id, c]));
  let refreshed = 0;
  for (const req of Object.values(state.requests)) {
    if (req.status !== 'pending' || req.awaitingNewTimes || !Array.isArray(req.offered)) continue;
    const hasPast = req.offered.some((s) => isSlotPast(s, state.clock));
    const tooFew = req.offered.length < 2;
    if (!hasPast && !tooFew) continue;
    const client = clientById.get(req.clientId);
    const session = client && client.sessions.find((s) => s.id === req.sessionId);
    if (!client || !session) continue;
    req.offered = generateOffers(state, client, session, hours, state.clock.day, req.missedCount || 0, req.offersRevision || 0);
    refreshed++;
  }
  return refreshed;
}

export function markRequestMissed(state, request, clients, config, { doubleBooked = false } = {}) {
  if (!request || request.status !== 'booked' || !request.booked) return null;
  const client = (clients || []).find((c) => c.id === request.clientId);
  if (!client) return null;
  const missedSlot = { ...request.booked };
  const session = (client.sessions || []).find((s) => s.id === request.sessionId) || { id: request.sessionId, title: 'our meeting' };
  const sc = { ...DEFAULT_SCORING, ...((config && config.scoring) || {}) };
  const hours = (config && config.clock && config.clock.meetingHours) || MEETING_HOURS;
  const hidden = ensureClientState(state, client);
  const beforeTrust = hidden.trust;
  const beforeRisk = hidden.risk;
  const beforeRep = state.reputation ?? 0;

  hidden.trust = clamp(hidden.trust + sc.missingTrustPenalty, 0, 100);
  hidden.risk = clamp(hidden.risk + sc.missingRiskIncrease, 0, 100);
  state.reputation = clamp((state.reputation ?? 0) + sc.missingReputationPenalty, 0, 100);

  request.missedCount = (request.missedCount || 0) + 1;
  request.status = 'pending';
  request.booked = null;
  request.awaitingNewTimes = false;
  request.reofferAt = null;
  request.offersRevision = (request.offersRevision || 0) + 1;
  request.offered = generateOffers(state, client, session, hours, state.clock.day, request.missedCount, request.offersRevision);

  const body = doubleBooked
    ? `I waited for you on ${formatSlot(missedSlot)}, but you were with someone else. I felt let down. I still want to talk — could we try one of the new times I sent?`
    : `I waited for you on ${formatSlot(missedSlot)}, but you did not come. I felt let down. I still want to try — could we meet at one of the new times I sent?`;
  addInbox(state, {
    from: client.name,
    subject: `Missed appointment: ${session.title}`,
    body,
    kind: 'missed',
    clientId: client.id,
    sessionId: session.id,
    requestKey: requestKey(client.id, request.sessionId),
    template: doubleBooked ? 'inbox.missed.bodyDouble' : 'inbox.missed.body',
    params: { clientId: client.id, sessionId: request.sessionId, title: session.title, slot: missedSlot, slots: request.offered, doubleBooked }
  });

  return {
    key: requestKey(client.id, request.sessionId),
    clientId: client.id,
    sessionId: request.sessionId,
    slot: missedSlot,
    doubleBooked,
    trustDelta: hidden.trust - beforeTrust,
    riskDelta: hidden.risk - beforeRisk,
    reputationDelta: state.reputation - beforeRep,
    missedCount: request.missedCount
  };
}

/**
 * Advance the clock in 30-minute steps, resolving missed appointments as each slot passes.
 * At 17:00 the clock wraps to the next day at 09:00. Booked slots that start at a given
 * half-hour are missed when the clock leaves that half-hour.
 */
export function advanceTime(state, hours, { clients = [], config } = {}) {
  const firstHour = (config && config.clock && config.clock.firstHour) ?? 9;
  const lastHour = (config && config.clock && config.clock.lastHour) ?? 17;
  const steps = Math.max(0, Math.round((Number(hours) || 0) / HALF_HOUR));
  const missed = [];
  let daysPassed = 0;
  for (let i = 0; i < steps; i++) {
    const leaveDay = state.clock.day;
    const leaveIdx = hourIndex(state.clock.hour);
    if (state.clock.hour >= firstHour - EPS && state.clock.hour < lastHour - EPS) {
      for (const req of Object.values(state.requests || {})) {
        if (req.status === 'booked' && req.booked && req.booked.day === leaveDay && hourIndex(req.booked.hour) === leaveIdx) {
          const miss = markRequestMissed(state, req, clients, config, { doubleBooked: false });
          if (miss) missed.push(miss);
        }
      }
    }
    let nextHour = roundHour(state.clock.hour + HALF_HOUR);
    if (nextHour >= lastHour - EPS) {
      nextHour = firstHour;
      state.clock.day += 1;
      daysPassed += 1;
    }
    state.clock.hour = nextHour;
  }
  processDueReoffers(state, clients, config);
  refreshPendingOffers(state, clients, config);
  return { missed, daysPassed, day: state.clock.day, hour: state.clock.hour };
}

/** Hours remaining until the next morning's firstHour (can be a .5 value). */
export function hoursUntilNextDay(state, config) {
  const firstHour = (config && config.clock && config.clock.firstHour) ?? 9;
  const lastHour = (config && config.clock && config.clock.lastHour) ?? 17;
  if (state.clock.hour < firstHour - EPS || state.clock.hour >= lastHour - EPS) return 1;
  return roundHour(lastHour - state.clock.hour);
}

export function endDay(state, { clients = [], config } = {}) {
  return advanceTime(state, hoursUntilNextDay(state, config), { clients, config });
}

/** Look up travel time (hours) for a route. routes may be data/routes.json { routes:[...] } or a matrix object. */
export function getTravelHours(fromId, toId, routes = null, config = null) {
  if (fromId === toId) return 0;
  const fallback = (config && config.clock && Number(config.clock.travelHours)) || 1;
  if (!routes) return fallback;
  if (Array.isArray(routes.routes)) {
    const hit = routes.routes.find((r) => (r.from === fromId && r.to === toId) || (r.from === toId && r.to === fromId));
    return hit && Number.isFinite(Number(hit.hours)) ? Number(hit.hours) : fallback;
  }
  if (routes[fromId] && Number.isFinite(Number(routes[fromId][toId]))) return Number(routes[fromId][toId]);
  return fallback;
}

/** Travel = advance by the route's travel time (resolving missed slots), then arrive on the target planet. */
export function travelTo(state, planetId, { clients = [], config, routes = null } = {}) {
  if (state.currentPlanetId === planetId) return { ok: true, already: true, missed: [], daysPassed: 0, hours: 0 };
  const hours = getTravelHours(state.currentPlanetId, planetId, routes, config);
  const res = advanceTime(state, hours, { clients, config });
  state.currentPlanetId = planetId;
  return { ok: true, hours, missed: res.missed, daysPassed: res.daysPassed, day: state.clock.day, hour: state.clock.hour };
}

export function canStartSession(state, client, session, config) {
  if (state.activeSession) return { ok: false, reason: 'busy', message: 'Finish the current meeting and its record first.' };
  const key = requestKey(client.id, session.id);
  const req = state.requests && state.requests[key];
  if (!req) return { ok: false, reason: 'no_request', message: 'No appointment request exists for this session.' };
  if (req.status === 'pending') return { ok: false, reason: 'not_booked', message: 'Book one of the offered times first.' };
  if (req.status !== 'booked') return { ok: false, reason: 'not_booked', message: 'This appointment is not booked.' };
  if (!req.booked || req.booked.day !== state.clock.day || hourIndex(req.booked.hour) !== hourIndex(state.clock.hour)) {
    return { ok: false, reason: 'wrong_time', message: `This appointment is booked for ${req.booked ? formatSlot(req.booked) : 'another time'}.` };
  }
  if (state.currentPlanetId !== client.planetId) {
    return { ok: false, reason: 'wrong_planet', message: `You need to be on ${client.planetId} for this meeting.` };
  }
  return { ok: true, key, request: req, message: 'Ready to begin.' };
}

/** Begin a booked meeting at the exact slot and planet. Resolves double-bookings as missed. */
export function startMeeting(state, client, session, { clients = [], config, extensions = null } = {}) {
  const check = canStartSession(state, client, session, config);
  if (!check.ok) return check;
  const key = check.key;
  const slot = { ...check.request.booked };
  const doubleBooked = [];
  for (const [k, r] of Object.entries(state.requests)) {
    if (k === key) continue;
    if (r.status === 'booked' && r.booked && r.booked.day === slot.day && hourIndex(r.booked.hour) === hourIndex(slot.hour)) {
      const miss = markRequestMissed(state, r, clients, config, { doubleBooked: true });
      if (miss) doubleBooked.push(miss);
    }
  }
  const durationMin = (check.request.durationMin === 30 || check.request.durationMin === 60)
    ? check.request.durationMin
    : normalizeSessionDuration(session, config);
  check.request.status = 'in_session';
  check.request.durationMin = durationMin;
  const live = startDialogue(state, client, session, { durationMin, extensions });
  state.activeSession = {
    clientId: client.id,
    sessionId: session.id,
    requestKey: key,
    live,
    skipped: false,
    pendingDoc: false,
    docPicked: null,
    docIdeas: '',
    startedDay: slot.day,
    startedHour: roundHour(slot.hour),
    durationMin
  };
  return { ok: true, key, live, doubleBooked, durationMin };
}

/** Finish an active dialogue (legacy helper). */
export function finishDialoguePhase(state) {
  if (!state.activeSession) return false;
  state.activeSession.pendingDoc = true;
  return true;
}

// ---------------------------------------------------------------------------
// Session completion & progression
// ---------------------------------------------------------------------------

export function completeSession(state, client, session, live, { picked, ideas = '', bank, config, skipped = false, clients = [] } = {}) {
  ensureClientState(state, client);
  const sc = { ...DEFAULT_SCORING, ...((config && config.scoring) || {}) };
  const casework = scoreDialogue(session, live, { skipped, cap: sc.borzoiCaseworkCap });
  const documentation = scoreDocumentation(session, picked, bank, {
    wrongPenalty: sc.documentationWrongPenalty,
    skipped,
    cap: sc.borzoiDocumentationCap
  });
  const rewards = computeSessionRewards({
    caseworkPct: casework.caseworkPct,
    documentationPct: documentation.documentationPct,
    skipped,
    optionZiki: live.optionZiki || 0,
    config
  });
  const outcome = gradeOutcome(casework.caseworkPct);
  const startDay = state.clock.day;
  const startHour = roundHour(state.clock.hour);
  const durationMin = (live && (live.durationMin === 30 || live.durationMin === 60)) ? live.durationMin : normalizeSessionDuration(session, config);

  state.ziki = Math.max(0, (state.ziki || 0) + rewards.baseCasework + rewards.baseDocumentation + rewards.followUpBonus);
  if (!casework.skipped && documentation.documentationPct >= sc.followUpBonusThreshold) {
    state.reputation = clamp((state.reputation || 0) + sc.followUpReputationBonus, 0, 100);
  }

  const record = {
    completed: true,
    day: startDay,
    hour: startHour,
    durationMin,
    caseworkPct: casework.caseworkPct,
    documentationPct: documentation.documentationPct,
    documentationPicked: normalizePicked(picked, bank),
    ideas: String(ideas || ''),
    choices: deepClone(live.choices || []),
    outcome,
    outcomeText: (session.outcomes && session.outcomes[outcome]) || '',
    zikiEarned: rewards.total,
    rewards,
    skipped: Boolean(casework.skipped),
    debriefSeen: false,
    documentationFeedback: documentation.feedback || '',
    borzoiSummary: (live && live.borzoiHandover) || null
  };

  if (!state.sessions) state.sessions = {};
  if (!state.sessions[client.id]) state.sessions[client.id] = {};
  state.sessions[client.id][session.id] = record;
  if (!Array.isArray(state.recordIds)) state.recordIds = [];
  const key = requestKey(client.id, session.id);
  if (!state.recordIds.includes(key)) state.recordIds.push(key);

  if (state.requests && state.requests[key]) {
    state.requests[key].status = 'completed';
    state.requests[key].completedDay = startDay;
    state.requests[key].completedHour = startHour;
  }
  if (state.activeSession && state.activeSession.clientId === client.id && state.activeSession.sessionId === session.id) {
    state.activeSession = null;
  }

  const missed = advanceTime(state, durationMin / 60, { clients, config });
  return { ok: true, key, record, casework, documentation, rewards, outcome, outcomeText: record.outcomeText, missed };
}

export function availableCampaignEvents(state, campaign) {
  const completed = countCompletedSessions(state);
  const triggered = new Set((state.events && state.events.triggered) || []);
  return (campaign.events || []).filter((ev) => {
    const trig = ev.trigger || {};
    if (triggered.has(ev.id)) return false;
    if (trig.completedSessions !== undefined && completed < trig.completedSessions) return false;
    if (trig.day !== undefined && state.clock.day < trig.day) return false;
    return true;
  });
}

export function campaignEffectApply(state, effects = {}) {
  const applied = { tension: 0, reputation: 0, ziki: 0 };
  if (effects.tension) {
    const b = state.tension ?? 0;
    state.tension = clamp(b + Math.round(effects.tension), 0, 100);
    applied.tension = state.tension - b;
  }
  if (effects.reputation) {
    const b = state.reputation ?? 0;
    state.reputation = clamp(b + Math.round(effects.reputation), 0, 100);
    applied.reputation = state.reputation - b;
  }
  if (effects.ziki) {
    const add = Math.max(0, Math.round(effects.ziki));
    state.ziki = Math.max(0, (state.ziki ?? 0) + add);
    applied.ziki = add;
  }
  return applied;
}

export function visibleCampaignOptions(event, state) {
  const ctx = {
    flags: [],
    globalFlags: state.globalFlags || [],
    hidden: {},
    global: { reputation: state.reputation ?? 0, tension: state.tension ?? 0, war: Boolean(state.war && state.war.active) }
  };
  const list = [];
  (event.options || []).forEach((option, index) => {
    if (evaluateCondition(option.when, ctx)) list.push({ option, index });
  });
  if (!list.length) (event.options || []).forEach((option, index) => list.push({ option, index, fallback: true }));
  return list;
}

export function checkWar(state, campaign) {
  if (!state.war) state.war = { active: false, startedDay: null };
  if (state.war.active) return false;
  if (countCompletedSessions(state) < (campaign.warMinSessions ?? 4)) return false;
  if ((state.tension || 0) < (campaign.warThreshold ?? 78)) return false;
  state.war.active = true;
  state.war.startedDay = state.clock.day;
  if (!state.events) state.events = { triggered: [], history: [], summitDone: false, endingId: null, ended: false };
  state.events.history.push({ id: 'war_declared', day: state.clock.day, hour: state.clock.hour, outcome: 'War declared across the trade lanes.' });
  addInbox(state, {
    from: 'Concord of Care — Emergency Channel',
    subject: 'WAR DECLARED — the Midnight Signal answered',
    body: 'The tariff standoff has crossed the line. Shots have been fired across the merchant lane and the Concord Table has broken off talks. Your caseload is now a frontline. The game continues: keep appointments, keep records, keep people safe where you can. A ceasefire table is still possible at the Prismara Summit.',
    kind: 'campaign',
    template: 'inbox.war',
    params: { day: state.clock.day, tension: state.tension }
  });
  return true;
}

/** Check for newly triggered dispatches, war declaration and summit status. */
export function advanceCampaign(state, campaign) {
  if (!state.events) state.events = { triggered: [], history: [], summitDone: false, endingId: null, ended: false };
  if (!state.war) state.war = { active: false, startedDay: null };
  const warStarted = checkWar(state, campaign);
  return {
    pendingEvents: availableCampaignEvents(state, campaign),
    warStarted,
    warActive: Boolean(state.war.active),
    summitAvailable: isSummitAvailable(state, campaign)
  };
}

export function resolveEventOption(state, campaign, eventId, optionIndex) {
  const event = (campaign.events || []).find((e) => e.id === eventId);
  if (!event) return { ok: false, error: 'unknown_event' };
  const option = event.options[optionIndex];
  if (!option) return { ok: false, error: 'unknown_option' };
  if (!state.events) state.events = { triggered: [], history: [], summitDone: false, endingId: null, ended: false };
  if (!state.events.triggered.includes(event.id)) state.events.triggered.push(event.id);
  const applied = campaignEffectApply(state, option.effects || {});
  addGlobalFlags(state, [...(option.globalFlags || []), ...(option.setGlobalFlags || [])]);
  const entry = { id: event.id, day: state.clock.day, hour: state.clock.hour, optionIndex, outcome: option.outcome || '', effectsApplied: applied };
  state.events.history.push(entry);
  addInbox(state, {
    from: event.from || 'Concord of Care',
    subject: `Dispatch resolved: ${event.title}`,
    body: option.outcome || '',
    kind: 'campaign',
    template: 'inbox.dispatch',
    params: { eventId: event.id, optionIndex, title: event.title }
  });
  const warStarted = checkWar(state, campaign);
  return { ok: true, event, option, outcome: option.outcome || '', applied, warStarted, warActive: Boolean(state.war.active) };
}

export function isSummitAvailable(state, campaign) {
  if (!state.events) return false;
  if (state.events.summitDone) return false;
  if (countCompletedSessions(state) < (campaign.finaleMinSessions ?? 6)) return false;
  if (state.clock.day < (campaign.finaleMinDay ?? 1)) return false;
  return true;
}

export function endingMatches(when, state) {
  return evaluateCondition(when, {
    flags: [],
    globalFlags: state.globalFlags || [],
    hidden: {},
    global: { reputation: state.reputation ?? 0, tension: state.tension ?? 0, war: Boolean(state.war && state.war.active) }
  });
}

export function chooseEnding(state, campaign) {
  for (const ending of campaign.endings || []) {
    if (endingMatches(ending.when || {}, state)) return ending;
  }
  const list = campaign.endings || [];
  return list[list.length - 1] || null;
}

export function resolveSummitOption(state, campaign, optionIndex) {
  const summit = campaign.summit || {};
  const option = (summit.options || [])[optionIndex];
  if (!option) return { ok: false, error: 'unknown_option' };
  if (!state.events) state.events = { triggered: [], history: [], summitDone: false, endingId: null, ended: false };
  if (!state.war) state.war = { active: false, startedDay: null };
  const applied = campaignEffectApply(state, option.effects || {});
  addGlobalFlags(state, [...(option.globalFlags || []), ...(option.setGlobalFlags || [])]);
  state.events.history.push({ id: 'summit', day: state.clock.day, hour: state.clock.hour, optionIndex, outcome: option.outcome || '', effectsApplied: applied });
  let warStarted = false;
  if (!state.war.active) warStarted = checkWar(state, campaign);
  state.events.summitDone = true;
  const ending = chooseEnding(state, campaign);
  state.events.endingId = ending ? ending.id : null;
  state.events.ended = true;
  return { ok: true, option, outcome: option.outcome || '', ending, applied, warStarted, warActive: Boolean(state.war.active) };
}

/** Called after a session's documentation is submitted: unlock wave, new requests, campaign check. */
export function postSessionPipeline(state, { clients, planets, config, campaign }) {
  const newClients = applyUnlockWave(state, clients, planets, (campaign && campaign.unlockEverySessions) || 2);
  const newRequests = ensureRequests(state, clients, config);
  const camp = advanceCampaign(state, campaign);
  return { newClients, newRequests, pendingEvents: camp.pendingEvents, warStarted: camp.warStarted, warActive: camp.warActive, summitAvailable: camp.summitAvailable };
}

export function initGameState(state, { clients, planets, config, campaign, playerName = 'Spacellor' }) {
  if (!state.requests) state.requests = {};
  const newClients = applyUnlockWave(state, clients, planets, (campaign && campaign.unlockEverySessions) || 2);
  const newRequests = ensureRequests(state, clients, config);
  const roleIds = (state.settings && state.settings.roles) || [];
  addInbox(state, {
    from: 'Concord of Care',
    subject: `Welcome aboard, ${playerName}`,
    body: `Your commission as an interstellar social worker is active. Your first clients have sent appointment requests to this device. Book a time you can keep, travel to the client's planet before the hour, and remember: miss an appointment and someone is left waiting.`,
    kind: 'system',
    template: 'inbox.welcome',
    params: { playerName, roleIds }
  });
  const camp = advanceCampaign(state, campaign);
  return { newClients, newRequests, pendingEvents: camp.pendingEvents, warStarted: camp.warStarted };
}

/** Utility for UI/tests: summarize all requests involving a client. */
export function requestsForClient(state, clientId) {
  return Object.entries(state.requests || {})
    .filter(([, r]) => r.clientId === clientId)
    .map(([key, r]) => ({ key, ...r }));
}

/** Utility for UI: find active request for a specific session. */
export function getRequest(state, clientId, sessionId) {
  return (state.requests || {})[requestKey(clientId, sessionId)] || null;
}
