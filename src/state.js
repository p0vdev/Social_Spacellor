// Save state defaults, localStorage persistence, export/import helpers.

import { deepClone, roundHour, clamp } from './core.js';

export const DEFAULT_CREATURE = {
  body: 'orb',
  limbs: 'stubby',
  eyes: 'button',
  mouth: 'soft',
  pattern: 'spots',
  primary: '#8fd3ff',
  secondary: '#7c5cff',
  accent: '#ffd166',
  size: 1,
  stretch: 1,
  eyeSpacing: 27,
  eyeHeight: -16,
  clothes: null,
  clothesOffsetX: 0,
  clothesOffsetY: 0,
  clothesScale: 1,
  accessory: null
};

export const DEFAULT_SHIP = { hull: 'saucer', paint: 'aurora', part: null };

export const DEFAULT_SETTINGS = {
  roles: [],
  musicVolume: 0.3,
  sfxVolume: 0.6,
  textSpeed: 'normal',
  reducedMotion: false
};

export function defaultSettings(config) {
  return {
    ...DEFAULT_SETTINGS,
    roles: [...((config && config.creator && config.creator.defaultRoles) || [])]
  };
}

export function defaultState(config) {
  const now = new Date().toISOString();
  const start = (config && config.start) || {};
  return {
    version: 1,
    createdAt: now,
    updatedAt: now,
    player: null,
    settings: defaultSettings(config),
    clock: { day: start.day ?? 1, hour: start.hour ?? 9 },
    currentPlanetId: start.planetId || 'vainola',
    ziki: start.ziki ?? 80,
    reputation: start.reputation ?? 45,
    tension: start.tension ?? 30,
    war: { active: false, startedDay: null },
    hidden: {},
    clientFlags: {},
    globalFlags: [],
    activeClients: [],
    sessions: {},
    requests: {},
    activeSession: null,
    inbox: [],
    nextMsgId: 1,
    events: { triggered: [], history: [], summitDone: false, endingId: null, ended: false },
    ownedCosmetics: [],
    recordIds: [],
    quiz: { answered: {}, streak: 0, bestStreak: 0, totalCorrect: 0, totalAnswered: 0, zikiEarned: 0 },
    meta: { introSeen: false }
  };
}

export function createNewSave({ player, settings, config }) {
  const state = defaultState(config);
  const baseSettings = defaultSettings(config);
  state.player = {
    name: (player && player.name) || 'Nova',
    speciesName: (player && player.speciesName) || 'Starling',
    creature: { ...DEFAULT_CREATURE, ...((player && player.creature) || {}) },
    ship: { ...DEFAULT_SHIP, ...((player && player.ship) || {}) }
  };
  state.settings = {
    ...baseSettings,
    ...(settings || {}),
    roles: Array.isArray(settings && settings.roles) && settings.roles.length ? [...new Set(settings.roles)] : baseSettings.roles
  };
  const now = new Date().toISOString();
  state.createdAt = now;
  state.updatedAt = now;
  return state;
}

export function hydrateSave(raw, config) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !raw.player || typeof raw.player !== 'object') return null;
  if (raw.version && Number(raw.version) > 1) return null;
  const base = defaultState(config);
  const state = { ...base, ...deepClone(raw) };
  state.version = 1;
  state.settings = { ...base.settings, ...(raw.settings || {}) };
  if (!Array.isArray(state.settings.roles) || !state.settings.roles.length) state.settings.roles = base.settings.roles;
  else state.settings.roles = [...new Set(state.settings.roles)];
  state.settings.musicVolume = Number.isFinite(Number(state.settings.musicVolume)) ? Number(state.settings.musicVolume) : base.settings.musicVolume;
  state.settings.sfxVolume = Number.isFinite(Number(state.settings.sfxVolume)) ? Number(state.settings.sfxVolume) : base.settings.sfxVolume;
  if (!['slow', 'normal', 'fast', 'instant'].includes(state.settings.textSpeed)) state.settings.textSpeed = 'normal';
  state.settings.reducedMotion = Boolean(state.settings.reducedMotion);
  state.clock = { ...base.clock, ...(raw.clock || {}) };
  state.clock.day = Math.max(1, Math.round(Number(state.clock.day) || 1));
  const h = Math.round((Number(state.clock.hour) || 9) * 2) / 2;
  state.clock.hour = clamp(h, 9, 16.5);
  // v2 additions: normalise request fields so saves made before rebooking / 30-minute meetings still work.
  if (state.requests && typeof state.requests === 'object') {
    for (const req of Object.values(state.requests)) {
      if (!req || typeof req !== 'object') continue;
      if (req.durationMin === undefined) req.durationMin = null;
      if (req.awaitingNewTimes === undefined) req.awaitingNewTimes = false;
      if (req.reofferAt === undefined) req.reofferAt = null;
      if (req.offersRevision === undefined) req.offersRevision = 0;
      if (req.custom === undefined) req.custom = false;
      if (req.missedCount === undefined) req.missedCount = 0;
      if (Array.isArray(req.offered)) req.offered = req.offered.map((s) => ({ day: s.day, hour: roundHour(s.hour) }));
      if (req.booked && typeof req.booked === 'object') req.booked = { day: req.booked.day, hour: roundHour(req.booked.hour) };
    }
  }
  state.war = { ...base.war, ...(raw.war || {}) };
  state.quiz = { ...base.quiz, ...(raw.quiz || {}) };
  if (!state.quiz.answered || typeof state.quiz.answered !== 'object') state.quiz.answered = {};
  state.events = { ...base.events, ...(raw.events || {}) };
  for (const k of ['triggered', 'history']) if (!Array.isArray(state.events[k])) state.events[k] = [];
  for (const k of ['hidden', 'clientFlags', 'sessions', 'requests', 'meta']) {
    if (!state[k] || typeof state[k] !== 'object' || Array.isArray(state[k])) state[k] = base[k];
  }
  for (const k of ['globalFlags', 'activeClients', 'inbox', 'ownedCosmetics', 'recordIds']) {
    if (!Array.isArray(state[k])) state[k] = base[k];
  }
  state.player = {
    name: String(raw.player.name || 'Nova'),
    speciesName: String(raw.player.speciesName || 'Starling'),
    creature: { ...DEFAULT_CREATURE, ...(raw.player.creature || {}) },
    ship: { ...DEFAULT_SHIP, ...(raw.player.ship || {}) }
  };
  // creature placement fields added in v2
  const cr = state.player.creature;
  for (const [key, fallback, lo, hi] of [['size', 1, 0.8, 1.25], ['stretch', 1, 0.85, 1.25], ['eyeSpacing', 27, 18, 38], ['eyeHeight', -16, -30, -2], ['clothesOffsetX', 0, -20, 20], ['clothesOffsetY', 0, -20, 20], ['clothesScale', 1, 0.85, 1.15]]) {
    const n = Number(cr[key]);
    cr[key] = Number.isFinite(n) ? clamp(n, lo, hi) : fallback;
  }
  delete cr.clothesOffset; // legacy placeholder from earlier drafts, if any
  delete cr.eyeOffset;
  state.ziki = Math.max(0, Number(state.ziki) || 0);
  state.reputation = Math.max(0, Math.min(100, Number(state.reputation) || 0));
  state.tension = Math.max(0, Math.min(100, Number(state.tension) || 0));
  if (state.activeSession === undefined) state.activeSession = null;
  return state;
}

function storage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (_e) {
    /* ignore */
  }
  return null;
}

export function saveToStorage(state, config) {
  state.updatedAt = new Date().toISOString();
  const store = storage();
  if (!store) return false;
  try {
    store.setItem((config && config.storageKey) || 'social_spacellor_save_v1', JSON.stringify(state));
    return true;
  } catch (_e) {
    return false;
  }
}

export function loadFromStorage(config) {
  const store = storage();
  if (!store) return null;
  try {
    const text = store.getItem((config && config.storageKey) || 'social_spacellor_save_v1');
    if (!text) return null;
    return hydrateSave(JSON.parse(text), config);
  } catch (_e) {
    return null;
  }
}

export function clearStorage(config) {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem((config && config.storageKey) || 'social_spacellor_save_v1');
  } catch (_e) {
    /* ignore */
  }
}

export function exportSave(state) {
  return JSON.stringify(state, null, 2);
}

export function importSave(text, config) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (_e) {
    throw new Error('That file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object' || !raw.player) {
    throw new Error('That file does not look like a Social Spacellor save (no player found).');
  }
  if (raw.version && Number(raw.version) > 1) {
    throw new Error('That save was made by a newer version of Social Spacellor.');
  }
  const state = hydrateSave(raw, config);
  if (!state) throw new Error('The save file could not be read.');
  return state;
}
