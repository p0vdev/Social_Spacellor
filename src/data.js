// Loads all JSON data files. No network is needed at runtime beyond these local static files.

import { buildDocIndex } from './core.js';

const DATA_BASE = new URL('../data/', import.meta.url);

async function fetchJson(path) {
  const url = new URL(path, DATA_BASE);
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load data/${path} (${res.status})`);
  return res.json();
}

export async function loadGameData() {
  const [config, rolesData, planetsData, docBank, campaign, cosmeticsData, quiz, glossaryData, index] = await Promise.all([
    fetchJson('game.json'),
    fetchJson('roles.json'),
    fetchJson('planets.json'),
    fetchJson('documentation.json'),
    fetchJson('campaign.json'),
    fetchJson('cosmetics.json'),
    fetchJson('quiz.json'),
    fetchJson('glossary.json'),
    fetchJson('cases/index.json')
  ]);

  const files = Array.isArray(index.files) ? index.files : [];
  const clientFiles = await Promise.all(files.map((f) => fetchJson(`cases/${f}`)));

  const roles = rolesData.roles || [];
  const planets = planetsData.planets || [];
  const cosmetics = (cosmeticsData && cosmeticsData.items) || [];
  const clients = clientFiles
    .filter(Boolean)
    .map((client, idx) => ({ ...client, _order: idx }));

  const roleById = new Map(roles.map((r) => [r.id, r]));
  const planetById = new Map(planets.map((p) => [p.id, p]));
  const clientById = new Map(clients.map((c) => [c.id, c]));
  const cosmeticById = new Map(cosmetics.map((i) => [i.id, i]));
  const docMeta = buildDocIndex(docBank);

  return {
    config,
    roles,
    planets,
    clients,
    cases: clientFiles,
    documentation: docBank,
    campaign,
    cosmetics,
    quiz,
    glossary: glossaryData.terms || [],
    index,
    roleById,
    planetById,
    clientById,
    cosmeticById,
    docMeta
  };
}

export async function fetchQuizData() {
  return fetchJson('quiz.json');
}
