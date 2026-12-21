// Loads all JSON data files (English base + optional Finnish overlay/UI dictionaries).
// Returns { en, fi, uiFi }; the app keeps one mutable ctx.data object and swaps its fields on language change.

import { buildDocIndex } from './core.js';
import { applyFiData } from './localize.js';

const DATA_BASE = new URL('../data/', import.meta.url);
const UI_FILES = [
  'i18n/ui.titlesettings.fi.json',
  'i18n/ui.shell.fi.json',
  'i18n/ui.academy.fi.json',
  'i18n/ui.casework.fi.json',
  'i18n/ui.campaign.fi.json',
  'i18n/ui.main.fi.json'
];

async function fetchJson(path, { optional = false } = {}) {
  const url = new URL(path, DATA_BASE);
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) {
      if (optional && (res.status === 404 || res.status === 403)) return null;
      throw new Error(`Could not load data/${path} (${res.status})`);
    }
    return await res.json();
  } catch (err) {
    if (optional) return null;
    throw err;
  }
}

function finalize(raw) {
  const roles = raw.roles || [];
  const planets = raw.planets || [];
  const clients = raw.clients || [];
  const cosmetics = raw.cosmetics || [];
  const roleById = new Map(roles.map((r) => [r.id, r]));
  const planetById = new Map(planets.map((p) => [p.id, p]));
  const clientById = new Map(clients.map((c) => [c.id, c]));
  const cosmeticById = new Map(cosmetics.map((i) => [i.id, i]));
  return {
    config: raw.config,
    roles,
    planets,
    clients,
    documentation: raw.documentation,
    campaign: raw.campaign,
    cosmetics,
    quiz: raw.quiz,
    glossary: raw.glossary || [],
    extensions: raw.extensions || [],
    routes: raw.routes || null,
    index: raw.index,
    roleById,
    planetById,
    clientById,
    cosmeticById,
    docMeta: buildDocIndex(raw.documentation)
  };
}

export async function loadGameData() {
  const [config, rolesJson, planetsJson, docBank, campaign, cosmeticsJson, quiz, glossaryJson, index, routesJson, extensionsJson, fiOverlay] = await Promise.all([
    fetchJson('game.json'),
    fetchJson('roles.json'),
    fetchJson('planets.json'),
    fetchJson('documentation.json'),
    fetchJson('campaign.json'),
    fetchJson('cosmetics.json'),
    fetchJson('quiz.json'),
    fetchJson('glossary.json'),
    fetchJson('cases/index.json'),
    fetchJson('routes.json', { optional: true }),
    fetchJson('extensions.json', { optional: true }),
    fetchJson('i18n/fi.json', { optional: true })
  ]);

  const files = Array.isArray(index.files) ? index.files : [];
  const clientFiles = await Promise.all(files.map((f) => fetchJson(`cases/${f}`)));
  const uiParts = await Promise.all(UI_FILES.map((f) => fetchJson(f, { optional: true })));
  const uiFi = {};
  for (const part of uiParts) if (part && typeof part === 'object') Object.assign(uiFi, part);

  const raw = {
    config,
    roles: rolesJson.roles || [],
    planets: planetsJson.planets || [],
    clients: clientFiles.filter(Boolean).map((client, idx) => ({ ...client, _order: idx })),
    documentation: docBank,
    campaign,
    cosmetics: (cosmeticsJson && cosmeticsJson.items) || [],
    quiz,
    glossary: glossaryJson.terms || [],
    extensions: (extensionsJson && extensionsJson.modules) || [],
    routes: routesJson || null,
    index
  };

  const en = finalize(raw);
  const fi = finalize(applyFiData(raw, fiOverlay));
  return { en, fi, uiFi };
}

export async function fetchQuizData() {
  return fetchJson('quiz.json');
}
