// Social Spacellor — pure game rules.
// No DOM, no storage, no network. Imported by the browser app and by Node tests/validators.

export const HIDDEN_KEYS = ['trust', 'needs', 'risk', 'motivation', 'resources'];
export const HIDDEN_DEFAULTS = { trust: 35, needs: 50, risk: 40, motivation: 40, resources: 45 };
export const MEETING_HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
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

export function formatHour(hour) {
  const h = Number(hour);
  return `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`;
}

export function formatDay(day) {
  return `Day ${day}`;
}

export function formatSlot(slot) {
  return `${formatDay(slot.day)} · ${formatHour(slot.hour)}`;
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

// ---------------------------------------------------------------------------
// Conditions & hidden variables
// ---------------------------------------------------------------------------

/**
 * Evaluate a condition object against a context.
 * ctx: { flags: string[], globalFlags: string[], hidden: {...}, global: { reputation, tension, war } }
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
// Dialogue engine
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
    // Safety net for malformed data: never strand the player with zero options.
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

export function startDialogue(state, client, session) {
  const ctx = buildContext(state, client);
  const nodeId = resolveStartNode(client, session, ctx);
  const node = session.nodes[nodeId];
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
    skipped: false
  };
  return live;
}

export function stepDialogue(state, client, session, live, visibleIndex, { scale = 1 } = {}) {
  if (!live || live.ended) return { ok: false, error: 'ended' };
  const node = session.nodes[live.nodeId];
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

  const nextId = option.next || 'END';
  if (nextId === 'END') {
    live.nodeId = null;
    live.ended = true;
    live.atEnd = true;
  } else {
    const nextNode = session.nodes[nextId];
    if (!nextNode) {
      live.nodeId = null;
      live.ended = true;
      live.atEnd = true;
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

/** Let the borzoi pick the strongest visible option at each step. Effects are applied at reduced scale. */
export function autoResolveDialogue(state, client, session, { scale = 0.5 } = {}) {
  const live = startDialogue(state, client, session);
  live.skipped = true;
  const skippedSession = session;
  let guard = 0;
  while (guard++ < 64) {
    if (live.ended) break;
    const node = skippedSession.nodes[live.nodeId];
    if (!node || node.end || !Array.isArray(node.options)) {
      live.atEnd = true;
      break;
    }
    const ctx = buildContext(state, client);
    const visible = visibleOptions(node, ctx);
    if (!visible.length) {
      live.atEnd = true;
      break;
    }
    let bestPos = 0;
    let bestScore = -Infinity;
    visible.forEach((v, pos) => {
      const s = Number(v.option.score) || 0;
      if (s > bestScore) {
        bestScore = s;
        bestPos = pos;
      }
    });
    const res = stepDialogue(state, client, skippedSession, live, bestPos, { scale });
    if (!res.ok) break;
    if (res.ended) break;
    const nextNode = skippedSession.nodes[live.nodeId];
    if (!nextNode || nextNode.end) {
      live.atEnd = true;
      break;
    }
  }
  live.atEnd = true;
  return live;
}

/** Continue a live dialogue automatically (borzoi): pick the strongest visible option at each remaining step. */
export function autoCompleteDialogue(state, client, session, live, { scale = 0.5 } = {}) {
  if (!live) return autoResolveDialogue(state, client, session, { scale });
  live.skipped = true;
  let guard = 0;
  while (guard++ < 64) {
    if (live.ended) break;
    const node = session.nodes[live.nodeId];
    if (!node || node.end || !Array.isArray(node.options)) {
      live.atEnd = true;
      break;
    }
    const ctx = buildContext(state, client);
    const visible = visibleOptions(node, ctx);
    if (!visible.length) {
      live.atEnd = true;
      break;
    }
    let bestPos = 0;
    let bestScore = -Infinity;
    visible.forEach((v, pos) => {
      const s = Number(v.option.score) || 0;
      if (s > bestScore) {
        bestScore = s;
        bestPos = pos;
      }
    });
    const res = stepDialogue(state, client, session, live, bestPos, { scale });
    if (!res.ok) break;
    if (res.ended) break;
    const nextNode = session.nodes[live.nodeId];
    if (!nextNode || nextNode.end) {
      live.atEnd = true;
      break;
    }
  }
  live.atEnd = true;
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
    for (const category of bank.categories || []) {
      ids.push(...clean[sectionId][category.id]);
    }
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
  for (const [sectionId, section] of Object.entries(bank.sections || {})) {
    for (const category of bank.categories || []) {
      const expIds = (session.documentation && session.documentation[sectionId] && Array.isArray(session.documentation[sectionId][category.id]) ? session.documentation[sectionId][category.id] : []).filter((id) => expectedIds.has(id) && index[id]);
      const selIds = normalizePicked(picked, bank)[sectionId][category.id].filter((id) => index[id]);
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
  if (missingAll.length) {
    lines.push(`Not yet recorded: ${missingAll.slice(0, 10).join('; ')}${missingAll.length > 10 ? '; …' : ''}.`);
  }
  const wrongAll = [...wrong].map((id) => index[id].label);
  if (wrongAll.length) {
    lines.push(`Less-supported picks (worth checking against the dialogue): ${wrongAll.slice(0, 8).join('; ')}${wrongAll.length > 8 ? '; …' : ''}.`);
  }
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
  if (slot.day === clock.day && slot.hour <= clock.hour) return true;
  return false;
}

export function generateOffers(state, client, session, meetingHours = MEETING_HOURS, baseDay = null, missedCount = 0) {
  const hours = Array.isArray(meetingHours) && meetingHours.length ? meetingHours : MEETING_HOURS;
  const day = baseDay === null || baseDay === undefined ? state.clock.day : baseDay;
  const miss = missedCount ?? 0;
  const seed = hashString(`${client.id}:${session.id}:${day}:${miss}`);
  const offers = [];
  for (let i = 0; i < 3; i++) {
    const d = day + 1 + i;
    const hour = hours[(seed + i * 3 + i * i) % hours.length];
    offers.push({ day: d, hour });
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
  // requires.session is handled above; strip it before evaluating other condition keys.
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
      const req = {
        clientId: client.id,
        sessionId: session.id,
        status: 'pending',
        offered: generateOffers(state, client, session, hours, state.clock.day, 0),
        booked: null,
        createdDay: state.clock.day,
        missedCount: 0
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
          requestKey: key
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

export function bookRequest(state, key, slot) {
  const req = state.requests && state.requests[key];
  if (!req) return { ok: false, reason: 'no_request', message: 'That request no longer exists.' };
  if (req.status !== 'pending') return { ok: false, reason: 'not_pending', message: 'This request has already been booked or handled.' };
  const match = (req.offered || []).find((s) => s.day === slot.day && s.hour === slot.hour);
  if (!match) return { ok: false, reason: 'slot_not_offered', message: 'That time is not one of the offered slots.' };
  if (isSlotPast(match, state.clock)) return { ok: false, reason: 'slot_in_past', message: 'That time has already passed. New slots will be offered shortly.' };
  req.status = 'booked';
  req.booked = { day: match.day, hour: match.hour };
  const conflicts = Object.entries(state.requests)
    .filter(([k, r]) => k !== key && r.status === 'booked' && r.booked && r.booked.day === slot.day && r.booked.hour === slot.hour)
    .map(([k]) => k);
  return { ok: true, request: req, slot: match, conflicts };
}

export function refreshPendingOffers(state, clients, config) {
  if (!state.requests) return 0;
  const hours = (config && config.clock && config.clock.meetingHours) || MEETING_HOURS;
  const clientById = new Map((clients || []).map((c) => [c.id, c]));
  let refreshed = 0;
  for (const req of Object.values(state.requests)) {
    if (req.status !== 'pending' || !Array.isArray(req.offered)) continue;
    const hasPast = req.offered.some((s) => isSlotPast(s, state.clock));
    const tooFew = req.offered.length < 2;
    if (!hasPast && !tooFew) continue;
    const client = clientById.get(req.clientId);
    const session = client && client.sessions.find((s) => s.id === req.sessionId);
    if (!client || !session) continue;
    req.offered = generateOffers(state, client, session, hours, state.clock.day, req.missedCount || 0);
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
  request.offered = generateOffers(state, client, session, hours, state.clock.day, request.missedCount);

  const slotText = `${formatDay(missedSlot.day)} at ${formatHour(missedSlot.hour)}`;
  const body = doubleBooked
    ? `I waited for you on ${slotText}, but you were with someone else. I felt let down. I still want to talk — could we try one of the new times I sent?`
    : `I waited for you on ${slotText}, but you did not come. I felt let down. I still want to try — could we meet at one of the new times I sent?`;
  addInbox(state, {
    from: client.name,
    subject: `Missed appointment: ${session.title}`,
    body,
    kind: 'missed',
    clientId: client.id,
    sessionId: session.id,
    requestKey: requestKey(client.id, session.id)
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
 * Advance the clock hour by hour, resolving missed appointments as each slot passes.
 * At hour 17 the clock wraps to the next day at 09:00.
 */
export function advanceTime(state, hours, { clients = [], config } = {}) {
  const firstHour = (config && config.clock && config.clock.firstHour) ?? 9;
  const lastHour = (config && config.clock && config.clock.lastHour) ?? 17;
  const steps = Math.max(0, Math.round(hours || 0));
  const missed = [];
  let daysPassed = 0;
  for (let i = 0; i < steps; i++) {
    const leaveDay = state.clock.day;
    const leaveHour = state.clock.hour;
    if (leaveHour >= firstHour && leaveHour < lastHour) {
      for (const req of Object.values(state.requests || {})) {
        if (req.status === 'booked' && req.booked && req.booked.day === leaveDay && req.booked.hour === leaveHour) {
          const miss = markRequestMissed(state, req, clients, config, { doubleBooked: false });
          if (miss) missed.push(miss);
        }
      }
    }
    let nextHour = state.clock.hour + 1;
    if (nextHour >= lastHour) {
      nextHour = firstHour;
      state.clock.day += 1;
      daysPassed += 1;
    }
    state.clock.hour = nextHour;
  }
  refreshPendingOffers(state, clients, config);
  return { missed, daysPassed, day: state.clock.day, hour: state.clock.hour };
}

/** Hours remaining until the next morning's firstHour. */
export function hoursUntilNextDay(state, config) {
  const firstHour = (config && config.clock && config.clock.firstHour) ?? 9;
  const lastHour = (config && config.clock && config.clock.lastHour) ?? 17;
  if (state.clock.hour < firstHour || state.clock.hour >= lastHour) return 1;
  return lastHour - state.clock.hour;
}

export function endDay(state, { clients = [], config } = {}) {
  return advanceTime(state, hoursUntilNextDay(state, config), { clients, config });
}

/** Travel = advance one hour (resolving missed slots), then arrive on the target planet. */
export function travelTo(state, planetId, { clients = [], config } = {}) {
  if (state.currentPlanetId === planetId) return { ok: true, already: true, missed: [], daysPassed: 0 };
  const hours = (config && config.clock && config.clock.travelHours) ?? 1;
  const res = advanceTime(state, hours, { clients, config });
  state.currentPlanetId = planetId;
  return { ok: true, missed: res.missed, daysPassed: res.daysPassed, day: state.clock.day, hour: state.clock.hour };
}

export function canStartSession(state, client, session, config) {
  if (state.activeSession) return { ok: false, reason: 'busy', message: 'Finish the current meeting and its record first.' };
  const key = requestKey(client.id, session.id);
  const req = state.requests && state.requests[key];
  if (!req) return { ok: false, reason: 'no_request', message: 'No appointment request exists for this session.' };
  if (req.status === 'pending') return { ok: false, reason: 'not_booked', message: 'Book one of the offered times first.' };
  if (req.status !== 'booked') return { ok: false, reason: 'not_booked', message: 'This appointment is not booked.' };
  if (!req.booked || req.booked.day !== state.clock.day || req.booked.hour !== state.clock.hour) {
    return { ok: false, reason: 'wrong_time', message: `This appointment is booked for ${req.booked ? formatSlot(req.booked) : 'another time'}.` };
  }
  if (state.currentPlanetId !== client.planetId) {
    return { ok: false, reason: 'wrong_planet', message: `You need to be on ${client.planetId} for this meeting.` };
  }
  return { ok: true, key, request: req, message: 'Ready to begin.' };
}

/** Begin a booked meeting at the exact slot and planet. Resolves double-bookings as missed. */
export function startMeeting(state, client, session, { clients = [], config } = {}) {
  const check = canStartSession(state, client, session, config);
  if (!check.ok) return check;
  const key = check.key;
  const slot = { ...check.request.booked };
  const doubleBooked = [];
  for (const [k, r] of Object.entries(state.requests)) {
    if (k === key) continue;
    if (r.status === 'booked' && r.booked && r.booked.day === slot.day && r.booked.hour === slot.hour) {
      const miss = markRequestMissed(state, r, clients, config, { doubleBooked: true });
      if (miss) doubleBooked.push(miss);
    }
  }
  check.request.status = 'in_session';
  const live = startDialogue(state, client, session);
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
    startedHour: slot.hour
  };
  return { ok: true, key, live, doubleBooked };
}

/** Finish an active dialogue (used for option.next === 'END' paths or after the final node). */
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
  const startHour = state.clock.hour;

  // Option ziki was already added as choices were made; add the scored parts now.
  state.ziki = Math.max(0, (state.ziki || 0) + rewards.baseCasework + rewards.baseDocumentation + rewards.followUpBonus);
  if (!casework.skipped && documentation.documentationPct >= sc.followUpBonusThreshold) {
    state.reputation = clamp((state.reputation || 0) + sc.followUpReputationBonus, 0, 100);
  }

  const record = {
    completed: true,
    day: startDay,
    hour: startHour,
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
    documentationFeedback: documentation.feedback || ''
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

  const missed = advanceTime(state, (config && config.clock && config.clock.sessionHours) ?? 1, { clients, config });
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
    kind: 'campaign'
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
  addInbox(state, { from: event.from || 'Concord of Care', subject: `Dispatch resolved: ${event.title}`, body: option.outcome || '', kind: 'campaign' });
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
  // An escalatory summit choice can push a fragile peace over the war threshold.
  if (!state.war.active) {
    warStarted = checkWar(state, campaign);
  }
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
  const newClients = applyUnlockWave(state, clients, planets, (campaign && campaign.unlockEverySessions) || 2);
  const newRequests = ensureRequests(state, clients, config);
  const roleLabels = (state.settings && state.settings.roles) || [];
  addInbox(state, {
    from: 'Concord of Care',
    subject: `Welcome aboard, ${playerName}`,
    body: `Your commission as an interstellar social worker is active. You will find patient appointment requests waiting on this device. Book a time you can keep, travel to the client's planet before the hour, and remember: miss an appointment and someone is left waiting. Your enabled roles: ${roleLabels.join(', ') || 'none'}. The galaxy is tense — every conversation counts.`,
    kind: 'system'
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
