// Unit + integration tests for pure game rules. Run: node scripts/test-core.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as core from '../src/core.js';
import {
  defaultState,
  defaultSettings,
  createNewSave,
  hydrateSave,
  exportSave,
  importSave,
  DEFAULT_CREATURE,
  DEFAULT_SHIP
} from '../src/state.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameConfig = JSON.parse(readFileSync(join(ROOT, 'data', 'game.json'), 'utf8'));

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.error(`  ✖ ${name}\n    ${err && err.stack ? err.stack.split('\n').slice(0, 4).join('\n    ') : err}`);
  }
}

// ---------------------------------------------------------------------------
// Synthetic fixtures
// ---------------------------------------------------------------------------
const SECTIONS = ['bio', 'psych', 'social'];
const CATS = ['observations', 'needs', 'protective', 'risks', 'planned'];
const PREFIX = { bio: 'bio', psych: 'psy', social: 'soc' };
const miniBank = {
  categories: [
    { id: 'observations', label: 'Observations' },
    { id: 'needs', label: 'Assessed needs' },
    { id: 'protective', label: 'Protective factors' },
    { id: 'risks', label: 'Risks / concerns' },
    { id: 'planned', label: 'Planned support measures' }
  ],
  sections: {}
};
for (const sec of SECTIONS) {
  miniBank.sections[sec] = { label: sec, hint: 'hint', options: {} };
  for (const cat of CATS) {
    miniBank.sections[sec].options[cat] = [
      { id: `${PREFIX[sec]}_${cat}_a`, label: `${sec} ${cat} A` },
      { id: `${PREFIX[sec]}_${cat}_b`, label: `${sec} ${cat} B` }
    ];
  }
}
function docFor(sessionId) {
  return {
    bio: { observations: ['bio_observations_a'], needs: ['bio_needs_a'], protective: [], risks: [], planned: [] },
    psych: { observations: ['psy_observations_a'], needs: ['psy_needs_a'], protective: [], risks: [], planned: [] },
    social: { observations: ['soc_observations_a'], needs: ['soc_needs_a'], protective: [], risks: [], planned: [] },
    feedback: `Record feedback for ${sessionId}: observations and needs were supported by the dialogue.`
  };
}

function makeSession(id, visit, prevSession, { introVariant = false } = {}) {
  const n2opts = [
    { text: 'Explore what already helps.', quality: 'best', score: 3, method: 'Solution-focused questioning', effects: { trust: 4, motivation: 3, resources: 2, needs: 2, reputation: 0, tension: -1 }, setFlags: ['plan'], feedback: 'Builds on existing strengths.', next: 'n3' },
    { text: 'Ask a gentle open question.', quality: 'good', score: 2, method: 'Open questions', effects: { trust: 2, motivation: 1, needs: 1 }, feedback: 'Keeps exploration open.', next: 'n3' },
    { text: 'Offer a suggestion straight away.', quality: 'mixed', score: 0, method: 'Advice giving', effects: { resources: 1 }, feedback: 'Premature advice can reduce ownership.', next: 'n3' },
    { text: 'Tell them what they should do.', quality: 'harmful', score: -2, method: 'Directing', effects: { trust: -4, risk: 4, motivation: -2, tension: 1 }, setFlags: ['lectured'], feedback: 'Takes choice away from the client.', next: 'n3' }
  ];
  if (introVariant) n2opts.push({ text: 'Return to the plan we made together last time.', quality: 'best', score: 4, method: 'Strengths-based follow-up', effects: { trust: 5, motivation: 4, resources: 2, reputation: 1 }, setFlags: ['followed_up'], when: { flagsAll: ['warm'] }, feedback: 'Continuity shows the client their work mattered.', next: 'n3' });
  const nodes = {
    n1: {
      speaker: 'client',
      text: 'I am not sure I should be here.',
      options: [
        { text: 'Thank you for coming. It took courage to walk in.', quality: 'best', score: 4, method: 'Affirmation', effects: { trust: 8, motivation: 4, risk: -3, needs: 3, resources: 2, reputation: 1, tension: -1, ziki: 2 }, setFlags: ['warm'], feedback: 'Warmth and affirmation lower defensiveness.', next: 'n2' },
        { text: 'You are welcome here. What would be useful today?', quality: 'good', score: 2, method: 'Open question', effects: { trust: 3, needs: 2, motivation: 1 }, feedback: 'Respectful and collaborative.', next: 'n2' },
        { text: 'Let us start with the form.', quality: 'mixed', score: 0, method: 'Procedural start', effects: { resources: 1 }, feedback: 'Procedures before connection can feel cold.', next: 'n2' },
        { text: 'You have to be here, so let us get it over with.', quality: 'harmful', score: -3, method: 'Confrontation', effects: { trust: -6, risk: 6, motivation: -3, reputation: -1, tension: 1 }, setFlags: ['dismissed'], feedback: 'Dismisses the client and escalates defensiveness.', next: 'n2' }
      ]
    },
    n2: { speaker: 'client', text: 'Things have been hard at home.', options: n2opts },
    n3: {
      speaker: 'client',
      text: 'Maybe one small step is possible.',
      options: [
        { text: 'What would be the smallest sign of progress?', quality: 'best', score: 3, method: 'Scaling question', effects: { trust: 3, motivation: 3, needs: 2, risk: -2, reputation: 0, tension: -1 }, setFlags: ['agreed_step'], feedback: 'Concrete small steps build self-efficacy.', next: 'END' },
        { text: 'That sounds like a good idea. Shall we write it down?', quality: 'good', score: 2, method: 'Collaborative planning', effects: { trust: 2, needs: 1, resources: 2 }, feedback: 'Supports the client in owning the plan.', next: 'end' },
        { text: 'Keep it in mind and see how it goes.', quality: 'mixed', score: 0, method: 'Vague encouragement', effects: { motivation: 0 }, feedback: 'Friendly, but leaves the plan floating.', next: 'end' },
        { text: 'You need to promise you will do this every day.', quality: 'harmful', score: -2, method: 'Pressure', effects: { trust: -4, risk: 3, motivation: -2, reputation: -1 }, setFlags: ['pressured'], feedback: 'Pressure undermines autonomy and honesty.', next: 'end' }
      ]
    },
    end: { end: true, speaker: 'client', text: 'Thank you. Same time next week?' }
  };
  if (introVariant) nodes.n1.textVariants = [{ when: { flagsAll: ['warm'] }, text: 'Last time you listened. I came back to try again.' }];
  return {
    id,
    visit,
    kind: visit === 1 ? 'initial' : 'return',
    title: `Meeting ${id}`,
    summary: 'A synthetic session.',
    requestMessage: 'Could we meet?',
    durationMin: 60,
    requires: { session: visit === 1 ? null : prevSession },
    start: 'n1',
    nodes,
    outcomes: { strong: 'Strong outcome text.', mixed: 'Mixed outcome text.', poor: 'Poor outcome text.' },
    debrief: { method: 'Affirmation / solution-focused questioning', whatWentWell: 'You stayed client-centred.', alternatives: 'Other responses were possible.', theory: 'Client-centred and solution-focused principles.' },
    documentation: docFor(id)
  };
}

function makeClient(id, planetId, role, hidden = {}) {
  return {
    id,
    name: `Client ${id}`,
    planetId,
    role,
    species: 'Testling',
    pronouns: 'they/them',
    ageStage: 'Adult',
    tagline: 'A test client.',
    summary: 'Synthetic.',
    portrait: { body: 'orb', limbs: 'stubby', eyes: 'button', mouth: 'soft', pattern: 'spots', primary: '#88ccff', secondary: '#7755ff', accent: '#ffd166' },
    hidden: { trust: 35, needs: 50, risk: 40, motivation: 40, resources: 45, ...hidden },
    sessions: [
      makeSession('s1', 1, null, { introVariant: false }),
      makeSession('s2', 2, 's1', { introVariant: true }),
      makeSession('s3', 3, 's2', { introVariant: true })
    ]
  };
}

const planets = [{ id: 'p1', name: 'Planet One' }, { id: 'p2', name: 'Planet Two' }];
const clients = [
  makeClient('c1', 'p1', 'family_counselling'),
  makeClient('c2', 'p1', 'family_counselling'),
  makeClient('c3', 'p2', 'couples_counselling'),
  makeClient('c4', 'p2', 'family_counselling'),
  makeClient('c5', 'p2', 'family_counselling')
];

const campaign = {
  warThreshold: 78,
  warMinSessions: 3,
  finaleMinSessions: 6,
  finaleMinDay: 4,
  unlockEverySessions: 2,
  events: [
    {
      id: 'e1', trigger: { completedSessions: 3 }, title: 'First dispatch', from: 'Concord', body: 'A first test dispatch.', tone: 'politics', art: 'seal',
      options: [
        { text: 'Calm option', effects: { tension: -7, reputation: 3 }, globalFlags: ['calm_1'], outcome: 'Tension eased.' },
        { text: 'Neutral option', effects: { tension: 0, reputation: 0, ziki: 5 }, outcome: 'A small reward.' },
        { text: 'Aggressive option', effects: { tension: 14, reputation: 1 }, globalFlags: ['hardline_1'], outcome: 'The standoff hardens.' }
      ]
    },
    {
      id: 'e2', trigger: { completedSessions: 6 }, title: 'Second dispatch', from: 'Concord', body: 'A second test dispatch.', tone: 'alert', art: 'signal',
      options: [
        { text: 'Use the accords', when: { globalFlagsAny: ['vainola_wellbeing_pact', 'calm_1'] }, effects: { tension: -16, reputation: 5 }, globalFlags: ['peace_bloc'], outcome: 'Accords hold.' },
        { text: 'Transparency option', effects: { tension: -6, reputation: 2 }, outcome: 'Tension eases modestly.' },
        { text: 'Leak coordinates', effects: { tension: 20, reputation: -1 }, outcome: 'The signal escalates.' },
        { text: 'Quiet archive', effects: { tension: 3, reputation: 0 }, outcome: 'Waiting has a cost.' }
      ]
    }
  ],
  summit: {
    title: 'The Test Table', from: 'Concord', body: 'A final test summit.',
    options: [
      { text: 'Mutual care compact', effects: { tension: -9, reputation: 4, ziki: 20 }, globalFlags: ['accord_signed'], outcome: 'A care compact passes.' },
      { text: 'Accord of accords', when: { globalFlagsAny: ['vainola_wellbeing_pact', 'calm_1'] }, effects: { tension: -14, reputation: 5, ziki: 25 }, globalFlags: ['accord_of_accords'], outcome: 'The accords become architecture.' },
      { text: 'Hardline tariffs', effects: { tension: 16, reputation: -2 }, globalFlags: ['table_hardline'], outcome: 'The table is thrown.' },
      { text: 'Let leaders speak', effects: { tension: 1, reputation: 0 }, outcome: 'The room finds its own level.' }
    ]
  },
  endings: [
    { id: 'accord_of_accords', title: 'Accord of Accords', when: { war: false, globalFlagsAll: ['accord_of_accords'], minReputation: 55, maxTension: 48 }, text: 'All accords hold.', advice: 'Advice A.' },
    { id: 'common_thread', title: 'Common Thread', when: { war: false, minReputation: 62, maxTension: 38 }, text: 'Care continues.', advice: 'Advice B.' },
    { id: 'fragile_orbit', title: 'Fragile Orbit', when: { war: false, maxTension: 76 }, text: 'Fragile but alive.', advice: 'Advice C.' },
    { id: 'quiet_mediator', title: 'Quiet Mediator', when: { war: false }, text: 'You did what you could.', advice: 'Advice D.' },
    { id: 'ashes_and_aid', title: 'Ashes and Aid', when: { war: true, minReputation: 58 }, text: 'Care after war.', advice: 'Advice E.' },
    { id: 'long_night', title: 'Long Night', when: { war: true }, text: 'The long night.', advice: 'Advice F.' }
  ]
};

function freshState({ roles = ['family_counselling'], ziki = 80, reputation = 45, tension = 30 } = {}) {
  const state = defaultState(gameConfig);
  state.player = { name: 'Tester', speciesName: 'Testling', creature: { ...DEFAULT_CREATURE }, ship: { ...DEFAULT_SHIP } };
  state.settings = { ...defaultSettings(gameConfig), roles };
  state.ziki = ziki;
  state.reputation = reputation;
  state.tension = tension;
  state.clock = { day: 1, hour: 9 };
  state.currentPlanetId = 'p1';
  return state;
}

function bootGame(options = {}) {
  const state = freshState(options);
  core.initGameState(state, { clients, planets, config: gameConfig, campaign, playerName: 'Tester' });
  return state;
}

function pickWrongDoc() {
  const picked = core.emptyPicked(miniBank);
  picked.bio.observations = ['bio_observations_a'];
  picked.bio.needs = ['bio_needs_a'];
  picked.psych.observations = ['psy_observations_a'];
  picked.psych.needs = ['psy_needs_a'];
  picked.social.observations = ['soc_observations_a'];
  picked.social.needs = ['soc_needs_a'];
  picked.bio.risks = ['bio_risks_b']; // one less-supported pick
  return picked;
}
function pickFiveRightOneWrong() {
  const picked = core.emptyPicked(miniBank);
  picked.bio.observations = ['bio_observations_a'];
  picked.bio.needs = ['bio_needs_a'];
  picked.psych.observations = ['psy_observations_a'];
  picked.psych.needs = ['psy_needs_a'];
  picked.social.observations = ['soc_observations_a'];
  picked.bio.risks = ['bio_risks_b'];
  return picked;
}

function clockJustBefore(state, slot) {
  if (slot.hour > 9) state.clock = { day: slot.day, hour: slot.hour - 1 };
  else state.clock = { day: Math.max(1, slot.day - 1), hour: 16 };
}

function ensureAtSlot(state, planetId, slot) {
  state.currentPlanetId = planetId;
  const res = core.travelTo(state, planetId, { clients, config: gameConfig });
  // travelTo is a no-op when already there; advance explicitly if needed.
  while (state.clock.day < slot.day || (state.clock.day === slot.day && state.clock.hour < slot.hour)) {
    core.advanceTime(state, 1, { clients, config: gameConfig });
  }
  return res;
}

function playBestDialogue(state, client, session) {
  const live = core.startDialogue(state, client, session);
  for (let i = 0; i < 10; i++) {
    const node = session.nodes[live.nodeId];
    if (!node || node.end || live.ended) break;
    const visible = core.visibleOptions(node, core.buildContext(state, client));
    // choose best available option by score
    let best = 0;
    visible.forEach((v, idx) => { if ((v.option.score || 0) > (visible[best].option.score || 0)) best = idx; });
    core.stepDialogue(state, client, session, live, best, { scale: 1 });
  }
  live.skipped = false;
  return live;
}

function completeSynthetic(state, client, session, { skipped = false } = {}) {
  let live;
  if (skipped) {
    live = core.autoCompleteDialogue(state, client, session, core.startDialogue(state, client, session), { scale: 0.5 });
  } else {
    live = playBestDialogue(state, client, session);
  }
  state.activeSession = { clientId: client.id, sessionId: session.id, live };
  if (!state.requests[core.requestKey(client.id, session.id)]) {
    state.requests[core.requestKey(client.id, session.id)] = { clientId: client.id, sessionId: session.id, status: 'booked', booked: { day: state.clock.day, hour: state.clock.hour }, offered: [], missedCount: 0 };
  }
  const picked = skipped ? core.autoFillDocumentation(session, miniBank, 0.6) : core.autoFillDocumentation(session, miniBank, 1);
  const res = core.completeSession(state, client, session, live, { picked, ideas: 'Reflection notes.', bank: miniBank, config: gameConfig, skipped, clients });
  const pipeline = core.postSessionPipeline(state, { clients, planets, config: gameConfig, campaign });
  return { res, pipeline, live };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
console.log('Social Spacellor — core tests');

test('condition evaluation handles flags, hidden values, global values and war', () => {
  const ctx = { flags: ['a', 'b'], globalFlags: ['g1'], hidden: { trust: 60, risk: 30 }, global: { reputation: 55, tension: 40, war: false } };
  assert.equal(core.evaluateCondition({ flagsAll: ['a', 'b'] }, ctx), true);
  assert.equal(core.evaluateCondition({ flagsAll: ['a', 'c'] }, ctx), false);
  assert.equal(core.evaluateCondition({ flagsAny: ['c', 'b'] }, ctx), true);
  assert.equal(core.evaluateCondition({ notFlags: ['c'] }, ctx), true);
  assert.equal(core.evaluateCondition({ notFlags: ['a'] }, ctx), false);
  assert.equal(core.evaluateCondition({ globalFlagsAll: ['g1'] }, ctx), true);
  assert.equal(core.evaluateCondition({ minTrust: 60, maxRisk: 30 }, ctx), true);
  assert.equal(core.evaluateCondition({ minTrust: 61 }, ctx), false);
  assert.equal(core.evaluateCondition({ minReputation: 55, maxTension: 39 }, ctx), false);
  assert.equal(core.evaluateCondition({ war: false }, ctx), true);
  assert.equal(core.evaluateCondition({ war: true }, ctx), false);
  assert.equal(core.evaluateCondition(undefined, ctx), true);
});

test('applyEffects clamps hidden/global values and scales for borzoi', () => {
  const state = freshState({ ziki: 50, reputation: 99, tension: 2 });
  const client = clients[0];
  state.hidden[client.id] = { trust: 98, needs: 50, risk: 3, motivation: 10, resources: 20 };
  const applied = core.applyEffects(state, client, { trust: 10, risk: -8, motivation: 5, resources: 4, needs: 6, reputation: 5, tension: -6, ziki: 10 }, 1);
  assert.equal(state.hidden[client.id].trust, 100);
  assert.equal(applied.hidden.trust, 2);
  assert.equal(state.hidden[client.id].risk, 0);
  assert.equal(state.reputation, 100);
  assert.equal(state.tension, 0);
  assert.equal(state.ziki, 60);
  const appliedHalf = core.applyEffects(state, client, { trust: -10, ziki: 9 }, 0.5);
  assert.equal(state.hidden[client.id].trust, 95);
  assert.equal(appliedHalf.hidden.trust, -5);
  assert.equal(state.ziki, 65); // +round(9 * 0.5) = +5
});

test('save round-trip preserves state and fills defaults on hydrate', () => {
  const state = bootGame();
  state.player.name = 'Nova';
  state.ziki = 123;
  state.inbox = [];
  state.globalFlags = ['x'];
  const raw = exportSave(state);
  const imported = importSave(raw, gameConfig);
  assert.equal(imported.player.name, 'Nova');
  assert.equal(imported.ziki, 123);
  assert.deepEqual(imported.globalFlags, ['x']);
  const older = JSON.parse(raw);
  delete older.quiz;
  delete older.settings.textSpeed;
  delete older.events;
  const hydrated = hydrateSave(older, gameConfig);
  assert.equal(hydrated.quiz.streak, 0);
  assert.equal(hydrated.settings.textSpeed, 'normal');
  assert.deepEqual(hydrated.events.triggered, []);
  assert.throws(() => importSave('{not json', gameConfig), /JSON/);
  assert.throws(() => importSave(JSON.stringify({ hello: 'world' }), gameConfig), /does not look/);
  assert.throws(() => importSave(JSON.stringify({ version: 99, player: { name: 'x' } }), gameConfig), /newer version/);
});

test('initGameState unlocks first eligible client per planet and creates requests', () => {
  const state = freshState();
  core.initGameState(state, { clients, planets, config: gameConfig, campaign, playerName: 'Tester' });
  assert.deepEqual(state.activeClients.sort(), ['c1', 'c4']);
  const reqKeys = Object.keys(state.requests).sort();
  assert.deepEqual(reqKeys, ['c1:s1', 'c4:s1']);
  for (const key of reqKeys) {
    const req = state.requests[key];
    assert.equal(req.status, 'pending');
    assert.equal(req.offered.length, 3);
    assert.ok(req.offered.every((s) => s.day >= 2));
    assert.ok(req.offered.every((s) => gameConfig.clock.meetingHours.includes(s.hour)));
  }
  assert.ok(state.inbox.some((m) => m.kind === 'system' && /Welcome/.test(m.subject)));
  assert.equal(state.inbox.filter((m) => m.kind === 'request').length, 2);
  assert.ok(state.hidden.c1 && state.hidden.c4);
  assert.equal(state.clientFlags.c1.length, 0);
});

test('generateOffers is deterministic for same inputs and varies by missed count/day', () => {
  const state = freshState();
  const a = core.generateOffers(state, clients[0], clients[0].sessions[0], gameConfig.clock.meetingHours, 1, 0);
  const b = core.generateOffers(state, clients[0], clients[0].sessions[0], gameConfig.clock.meetingHours, 1, 0);
  const c = core.generateOffers(state, clients[0], clients[0].sessions[0], gameConfig.clock.meetingHours, 1, 1);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 3);
  assert.deepEqual(a.map((s) => s.day), [2, 3, 4]);
});

test('booking: pending -> booked, invalid slot rejected, conflicts (double-booking) reported', () => {
  const state = bootGame();
  const slot = state.requests['c1:s1'].offered[0];
  const first = core.bookRequest(state, 'c1:s1', slot);
  assert.equal(first.ok, true);
  assert.equal(state.requests['c1:s1'].status, 'booked');
  assert.deepEqual(state.requests['c1:s1'].booked, { day: slot.day, hour: slot.hour });
  assert.equal(core.bookRequest(state, 'c1:s1', slot).ok, false);
  const badSlot = { day: 99, hour: 9 };
  const other = state.requests['c4:s1'].offered[0];
  const bad = core.bookRequest(state, 'c4:s1', badSlot);
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'slot_not_offered');
  // Force the same offered slot onto the second request to test conflict reporting.
  state.requests['c4:s1'].offered.push({ day: slot.day, hour: slot.hour });
  const second = core.bookRequest(state, 'c4:s1', slot);
  assert.equal(second.ok, true);
  assert.deepEqual(second.conflicts, ['c1:s1']);
});

test('advanceTime wraps 16 -> next day 09 and marks booked-but-unattended appointments missed', () => {
  const state = bootGame();
  const slot = state.requests['c1:s1'].offered[0];
  core.bookRequest(state, 'c1:s1', slot);
  state.clock = { day: slot.day - 1, hour: 16 };
  const r1 = core.advanceTime(state, 1, { clients, config: gameConfig });
  assert.deepEqual(state.clock, { day: slot.day, hour: 9 });
  assert.equal(r1.missed.length, 0);
  while (state.clock.day < slot.day || (state.clock.day === slot.day && state.clock.hour < slot.hour)) {
    core.advanceTime(state, 1, { clients, config: gameConfig });
  }
  assert.equal(state.requests['c1:s1'].status, 'booked');
  // Now leave the appointment hour without attending.
  const res = core.advanceTime(state, 1, { clients, config: gameConfig });
  assert.equal(res.missed.length, 1);
  assert.equal(res.missed[0].clientId, 'c1');
  assert.equal(state.requests['c1:s1'].status, 'pending');
  assert.equal(state.requests['c1:s1'].missedCount, 1);
  assert.equal(state.requests['c1:s1'].booked, null);
  assert.equal(state.requests['c1:s1'].offered.length, 3);
  assert.equal(state.hidden.c1.trust, 35 + gameConfig.scoring.missingTrustPenalty);
  assert.equal(state.hidden.c1.risk, 40 + gameConfig.scoring.missingRiskIncrease);
  assert.equal(state.reputation, 45 + gameConfig.scoring.missingReputationPenalty);
  assert.ok(state.inbox.some((m) => m.kind === 'missed' && m.clientId === 'c1'));
  assert.ok(state.requests['c1:s1'].offered.every((s) => s.day > state.clock.day));
});

test('stale pending offers refresh after days pass', () => {
  const state = bootGame();
  const before = state.requests['c1:s1'].offered;
  core.advanceTime(state, 30, { clients, config: gameConfig });
  const after = state.requests['c1:s1'].offered;
  assert.notDeepEqual(before, after);
  for (const slot of after) {
    assert.ok(slot.day > state.clock.day || (slot.day === state.clock.day && slot.hour > state.clock.hour));
  }
});

test('canStartSession enforces exact time, planet, booking and no active session', () => {
  const state = bootGame();
  const client = clients[0];
  const session = client.sessions[0];
  assert.equal(core.canStartSession(state, client, session, gameConfig).reason, 'not_booked');
  const slot = state.requests['c1:s1'].offered[0];
  core.bookRequest(state, 'c1:s1', slot);
  state.clock = { day: slot.day - 1, hour: 16 };
  assert.equal(core.canStartSession(state, client, session, gameConfig).reason, 'wrong_time');
  state.clock = { day: slot.day, hour: slot.hour };
  state.currentPlanetId = 'p2';
  assert.equal(core.canStartSession(state, client, session, gameConfig).reason, 'wrong_planet');
  state.currentPlanetId = 'p1';
  assert.equal(core.canStartSession(state, client, session, gameConfig).ok, true);
  state.activeSession = { clientId: 'c4', sessionId: 's1' };
  assert.equal(core.canStartSession(state, client, session, gameConfig).reason, 'busy');
});

test('travelTo advances one hour, resolves missed slots, then changes planet', () => {
  const state = bootGame();
  const slot = state.requests['c1:s1'].offered[0];
  core.bookRequest(state, 'c1:s1', slot);
  clockJustBefore(state, slot);
  state.currentPlanetId = 'p1';
  const dest = 'p2';
  // Travelling from p1 at the hour before the slot uses the hour, arriving at the slot hour on p2.
  const res = core.travelTo(state, dest, { clients, config: gameConfig });
  assert.equal(res.ok, true);
  assert.deepEqual(state.clock, { day: slot.day, hour: slot.hour });
  assert.equal(state.currentPlanetId, 'p2');
  assert.equal(res.missed.length, 0);
  // Travelling away during a booked hour misses that booking.
  const stateB = bootGame();
  const slot2 = stateB.requests['c4:s1'].offered[0];
  core.bookRequest(stateB, 'c4:s1', slot2);
  stateB.clock = { day: slot2.day, hour: slot2.hour };
  stateB.currentPlanetId = 'p2';
  const res2 = core.travelTo(stateB, 'p1', { clients, config: gameConfig });
  assert.equal(res2.missed.length, 1);
  assert.equal(res2.missed[0].clientId, 'c4');
  assert.equal(stateB.currentPlanetId, 'p1');
});

test('startMeeting double-booking marks the other client missed and records penalties', () => {
  const state = bootGame();
  const slot = { day: 2, hour: 10 };
  state.requests['c1:s1'].offered.push(slot);
  state.requests['c4:s1'].offered.push(slot);
  assert.equal(core.bookRequest(state, 'c1:s1', slot).ok, true);
  assert.equal(core.bookRequest(state, 'c4:s1', slot).ok, true);
  state.clock = { day: 2, hour: 10 };
  state.currentPlanetId = 'p1';
  const res = core.startMeeting(state, clients[0], clients[0].sessions[0], { clients, config: gameConfig });
  assert.equal(res.ok, true);
  assert.equal(res.doubleBooked.length, 1);
  assert.equal(res.doubleBooked[0].clientId, 'c4');
  assert.equal(res.doubleBooked[0].doubleBooked, true);
  assert.equal(state.requests['c4:s1'].status, 'pending');
  assert.equal(state.requests['c4:s1'].missedCount, 1);
  assert.equal(state.hidden.c4.trust, 35 + gameConfig.scoring.missingTrustPenalty);
  assert.equal(state.hidden.c4.risk, 40 + gameConfig.scoring.missingRiskIncrease);
  assert.equal(state.requests['c1:s1'].status, 'in_session');
  assert.equal(state.activeSession.clientId, 'c1');
  assert.equal(state.activeSession.live.nodeId, 'n1');
  assert.ok(state.inbox.some((m) => m.kind === 'missed' && m.clientId === 'c4'));
});

test('dialogue engine: transcripts, variants, conditional options, hidden effects, flags and direct END', () => {
  const state = freshState();
  const client = clients[0];
  core.ensureClientState(state, client);
  const s1 = client.sessions[0];
  const live = core.startDialogue(state, client, s1);
  assert.equal(live.transcript[0].text, 'I am not sure I should be here.');
  assert.equal(live.nodeId, 'n1');
  // Best path: n1 -> n2 -> n3 -> END
  const r1 = core.stepDialogue(state, client, s1, live, 0);
  assert.equal(r1.ok, true);
  assert.equal(live.nodeId, 'n2');
  assert.equal(state.hidden[client.id].trust, 35 + 8);
  assert.deepEqual(state.clientFlags[client.id], ['warm']);
  assert.equal(r1.applied.hidden.trust, 8);
  assert.equal(state.ziki, 80 + 2);
  core.stepDialogue(state, client, s1, live, 0);
  const r3 = core.stepDialogue(state, client, s1, live, 0);
  assert.equal(r3.ended, true);
  assert.equal(live.nodeId, null);
  assert.equal(live.rawScore, 4 + 3 + 3);
  assert.equal(live.minPossible, -3 + -2 + -2);
  assert.equal(live.maxPossible, 4 + 3 + 3);
  const score = core.scoreDialogue(s1, live);
  assert.equal(score.caseworkPct, 100);
  assert.equal(core.gradeOutcome(score.caseworkPct), 'strong');
  assert.equal(live.transcript.filter((e) => e.type === 'choice').length, 3);
  assert.equal(live.transcript[live.transcript.length - 1].type, 'choice');

  // Alternative path ending at a terminal node.
  const state2 = freshState();
  core.ensureClientState(state2, client);
  const live2 = core.startDialogue(state2, client, s1);
  core.stepDialogue(state2, client, s1, live2, 0);
  core.stepDialogue(state2, client, s1, live2, 0);
  const alt = core.stepDialogue(state2, client, s1, live2, 1);
  assert.equal(alt.ended, false);
  assert.equal(alt.atEnd, true);
  assert.equal(live2.nodeId, 'end');
  assert.equal(live2.transcript[live2.transcript.length - 1].text, 'Thank you. Same time next week?');
  assert.equal(core.stepDialogue(state2, client, s1, live2, 0).ok, false);
  const altScore = core.scoreDialogue(s1, live2);
  assert.equal(altScore.caseworkPct, Math.round(((4 + 3 + 2 + 7) / 17) * 100));

  // Poor path.
  const state3 = freshState();
  core.ensureClientState(state3, client);
  const live3 = core.startDialogue(state3, client, s1);
  core.stepDialogue(state3, client, s1, live3, 3);
  core.stepDialogue(state3, client, s1, live3, 3);
  core.stepDialogue(state3, client, s1, live3, 3);
  assert.equal(live3.rawScore, -7);
  assert.equal(core.scoreDialogue(s1, live3).caseworkPct, 0);
  assert.equal(state3.hidden[client.id].trust, 35 - 6 - 4 - 4);
  assert.equal(state3.hidden[client.id].risk, 40 + 6 + 4 + 3);
  assert.ok(state3.clientFlags[client.id].includes('dismissed'));
  assert.ok(state3.clientFlags[client.id].includes('pressured'));
});

test('persistent story: earlier flags change later session text and option visibility', () => {
  const coldState = freshState();
  const warmState = freshState();
  for (const st of [coldState, warmState]) { core.ensureClientState(st, clients[0]); }
  const s2 = clients[0].sessions[1];
  // Cold context: no warm flag.
  assert.equal(core.visibleOptions(s2.nodes.n2, core.buildContext(coldState, clients[0])).length, 4);
  assert.equal(core.resolveNodeText(s2.nodes.n1, core.buildContext(coldState, clients[0])), 'I am not sure I should be here.');
  // Warm context: flag set earlier (e.g. from s1).
  core.addClientFlags(warmState, clients[0].id, ['warm']);
  const warmCtx = core.buildContext(warmState, clients[0]);
  assert.equal(core.visibleOptions(s2.nodes.n2, warmCtx).length, 5);
  assert.equal(core.visibleOptions(s2.nodes.n2, warmCtx)[4].option.next, 'n3');
  assert.equal(core.resolveNodeText(s2.nodes.n1, warmCtx), 'Last time you listened. I came back to try again.');
  // Start variants support is tested with an inline session.
  const variantSession = { ...s2, start: 'n1', startVariants: [{ when: { flagsAll: ['warm'] }, node: 'n3' }] };
  assert.equal(core.startDialogue(warmState, clients[0], variantSession).nodeId, 'n3');
  assert.equal(core.startDialogue(coldState, clients[0], variantSession).nodeId, 'n1');
});

test('borzoi auto-completion picks strong options, applies half effects, sets flags, and caps at 45%', () => {
  const state = freshState();
  const client = clients[0];
  core.ensureClientState(state, client);
  const s1 = client.sessions[0];
  const live = core.startDialogue(state, client, s1);
  core.autoCompleteDialogue(state, client, s1, live, { scale: 0.5 });
  assert.equal(live.skipped, true);
  assert.equal(live.atEnd, true);
  assert.equal(live.choices.length, 3);
  assert.equal(state.hidden[client.id].trust, 35 + 4 + 2 + 2); // half of 8, 4 and 3 (rounded per step)
  assert.ok(state.clientFlags[client.id].includes('warm'));
  assert.equal(state.ziki, 80 + 1); // half of 2 ziki rounds to 1
  const score = core.scoreDialogue(s1, live, { skipped: true, cap: 45 });
  assert.equal(score.rawScore, 10);
  assert.equal(score.caseworkPct, 45);
  assert.equal(score.capApplied, true);
  assert.equal(core.gradeOutcome(score.caseworkPct), 'mixed');
});

test('documentation scoring: correct, wrong penalty, missed, caps, auto-fill and labels', () => {
  const s = clients[0].sessions[0];
  const full = core.autoFillDocumentation(s, miniBank, 1);
  const perfect = core.scoreDocumentation(s, full, miniBank, { wrongPenalty: 0.5 });
  assert.equal(perfect.documentationPct, 100);
  assert.equal(perfect.correct, 6);
  assert.equal(perfect.wrong, 0);
  assert.equal(perfect.missed, 0);
  assert.equal(perfect.sections.length, 6);
  const fiveWrong = core.scoreDocumentation(s, pickFiveRightOneWrong(), miniBank, { wrongPenalty: 0.5 });
  assert.equal(fiveWrong.correct, 5);
  assert.equal(fiveWrong.wrong, 1);
  assert.equal(fiveWrong.missed, 1);
  assert.equal(fiveWrong.documentationPct, 75); // (5 - 0.5) / 6 = 0.75
  assert.ok(fiveWrong.feedback.includes('Record feedback'));
  assert.ok(fiveWrong.lines[0].includes('Matched 5 of 6'));
  assert.ok(fiveWrong.sections.some((sec) => sec.missed.some((m) => m.id === 'soc_needs_a')));
  assert.ok(fiveWrong.sections.some((sec) => sec.wrong.some((m) => m.id === 'bio_risks_b')));
  const skipped = core.scoreDocumentation(s, full, miniBank, { skipped: true, cap: 45 });
  assert.equal(skipped.documentationPct, 45);
  assert.equal(skipped.capApplied, true);
  const auto = core.autoFillDocumentation(s, miniBank, 0.6);
  const autoScore = core.scoreDocumentation(s, auto, miniBank, { skipped: true, cap: 45 });
  assert.equal(autoScore.correct, 6); // one-item groups still fill at least one
  assert.equal(autoScore.documentationPct, 45);
  assert.equal(core.autoFillDocumentation(s, miniBank, 0.6).bio.risks.length, 0);
  assert.equal(core.scoreDocumentation(s, core.emptyPicked(miniBank), miniBank).documentationPct, 0);
});

test('rewards: weights, follow-up bonus, borzoi deduction', () => {
  const normal = core.computeSessionRewards({ caseworkPct: 100, documentationPct: 100, skipped: false, optionZiki: 4, config: gameConfig });
  assert.equal(normal.baseCasework, 35);
  assert.equal(normal.baseDocumentation, 35);
  assert.equal(normal.followUpBonus, 10);
  assert.equal(normal.optionZiki, 4);
  assert.equal(normal.total, 84);
  const lowDoc = core.computeSessionRewards({ caseworkPct: 80, documentationPct: 70, skipped: false, optionZiki: 0, config: gameConfig });
  assert.equal(lowDoc.followUpBonus, 0);
  assert.equal(lowDoc.total, 28 + 25);
  const skipped = core.computeSessionRewards({ caseworkPct: 45, documentationPct: 45, skipped: true, optionZiki: 2, config: gameConfig });
  assert.equal(skipped.followUpBonus, 0);
  assert.equal(skipped.total, 16 + 16 + 0 + 2);
});

test('autoFillDocumentation distributes picks evenly across non-empty categories', () => {
  const session = makeSession('doc_test', 1, null);
  session.documentation = {
    bio: { observations: ['bio_observations_a', 'bio_observations_b'], needs: ['bio_needs_a', 'bio_needs_b'], protective: ['bio_protective_a', 'bio_protective_b'], risks: [], planned: [] },
    psych: { observations: ['psy_observations_a'], needs: [], protective: [], risks: [], planned: [] },
    social: { observations: [], needs: ['soc_needs_a', 'soc_needs_b'], protective: [], risks: [], planned: [] },
    feedback: 'x'
  };
  const picked = core.autoFillDocumentation(session, miniBank, 0.6);
  assert.equal(picked.bio.observations.length, 1);
  assert.equal(picked.bio.needs.length, 1);
  assert.equal(picked.bio.protective.length, 1);
  assert.equal(picked.psych.observations.length, 1);
  assert.equal(picked.social.needs.length, 1);
  const res = core.scoreDocumentation(session, picked, miniBank, { skipped: true, cap: 45 });
  assert.equal(res.documentationPct, 45);
  assert.equal(res.expectedTotal, 9);
  assert.ok(res.correct >= 5);
});

test('completeSession scores both tasks, stores record, advances clock, clears activeSession and request', () => {
  const state = bootGame();
  const client = clients[0];
  const session = client.sessions[0];
  const slot = state.requests['c1:s1'].offered[0];
  core.bookRequest(state, 'c1:s1', slot);
  state.clock = { day: slot.day, hour: slot.hour };
  state.currentPlanetId = 'p1';
  const started = core.startMeeting(state, client, session, { clients, config: gameConfig });
  assert.equal(started.ok, true);
  const live = state.activeSession.live;
  core.stepDialogue(state, client, session, live, 0);
  core.stepDialogue(state, client, session, live, 0);
  core.stepDialogue(state, client, session, live, 0);
  const picked = core.autoFillDocumentation(session, miniBank, 1);
  const zikiBefore = state.ziki;
  const res = core.completeSession(state, client, session, live, { picked, ideas: 'I noticed warmth helped.', bank: miniBank, config: gameConfig, skipped: false, clients });
  assert.equal(res.casework.caseworkPct, 100);
  assert.equal(res.documentation.documentationPct, 100);
  assert.equal(res.record.outcome, 'strong');
  assert.equal(res.record.outcomeText, 'Strong outcome text.');
  assert.equal(state.sessions.c1.s1.completed, true);
  assert.equal(state.sessions.c1.s1.ideas, 'I noticed warmth helped.');
  assert.equal(state.sessions.c1.s1.skipped, false);
  assert.equal(state.requests['c1:s1'].status, 'completed');
  assert.equal(state.activeSession, null);
  // Option ziki 2 was already granted during choices; completion adds base 35 + 35 + 10 = 80.
  assert.equal(state.ziki, zikiBefore + 80);
  assert.equal(res.rewards.total, 82); // includes option ziki 2
  // One hour advanced from the booked slot.
  assert.deepEqual(state.clock, slot.hour === 16 ? { day: slot.day + 1, hour: 9 } : { day: slot.day, hour: slot.hour + 1 });
  assert.ok(state.recordIds.includes('c1:s1'));
});

test('borzoi-completed session caps both scores and reduces rewards, but keeps flags and story momentum', () => {
  const state = bootGame();
  const client = clients[0];
  const session = client.sessions[0];
  state.activeSession = { clientId: 'c1', sessionId: 's1' };
  const live = core.autoCompleteDialogue(state, client, session, core.startDialogue(state, client, session), { scale: 0.5 });
  const autoPicked = core.autoFillDocumentation(session, miniBank, 0.6);
  const res = core.completeSession(state, client, session, live, { picked: autoPicked, ideas: '', bank: miniBank, config: gameConfig, skipped: true, clients });
  assert.equal(res.casework.caseworkPct, 45);
  assert.equal(res.documentation.documentationPct, 45);
  assert.equal(res.record.outcome, 'mixed');
  assert.equal(res.record.skipped, true);
  assert.ok(state.clientFlags.c1.includes('warm'));
  assert.equal(res.rewards.followUpBonus, 0);
  assert.equal(res.rewards.baseCasework, 16);
  assert.equal(res.rewards.baseDocumentation, 16);
});

test('postSessionPipeline: unlock wave + next requests + campaign events', () => {
  const state = bootGame();
  const c1 = clients[0];
  const c4 = clients[3];
  const r1 = completeSynthetic(state, c1, c1.sessions[0]);
  // 1 completed: still wave 1; c1's s2 request appears.
  assert.equal(state.requests['c1:s2']?.status, 'pending');
  assert.equal(state.activeClients.length, 2);
  assert.equal(r1.pipeline.pendingEvents.length, 0);
  assert.ok(r1.pipeline.newRequests.includes('c1:s2'));
  // Second session hitting 2 completed unlocks wave 2: c2 (p1) and c5 (p2) become active.
  completeSynthetic(state, c1, c1.sessions[1]);
  assert.deepEqual([...state.activeClients].sort(), ['c1', 'c2', 'c4', 'c5']);
  assert.ok(state.requests['c2:s1'] && state.requests['c5:s1']);
  assert.ok(state.requests['c1:s3']);
  assert.equal(state.requests['c2:s1'].status, 'pending');
  // Third session triggers e1 dispatch.
  const r3 = completeSynthetic(state, c1, c1.sessions[2]);
  assert.equal(r3.pipeline.pendingEvents.length, 1);
  assert.equal(r3.pipeline.pendingEvents[0].id, 'e1');
  // c4(art? no c3 is couples; c4 not completed) - complete wave3 at 4 sessions would unlock c3 (couples) only if enabled role; not enabled.
  // Complete c4 sessions to reach 6 sessions for e2.
  completeSynthetic(state, c4, c4.sessions[0]);
  completeSynthetic(state, c4, c4.sessions[1]);
  const r6 = completeSynthetic(state, c4, c4.sessions[2]);
  assert.equal(state.activeClients.length, 4); // c3 stays inactive (couples role disabled)
  assert.equal(r6.pipeline.pendingEvents.length, 2); // e1 was never resolved, and e2 has now arrived
  assert.deepEqual(r6.pipeline.pendingEvents.map((e) => e.id), ['e1', 'e2']);
  assert.equal(core.countCompletedSessions(state), 6);
  assert.equal(core.isSummitAvailable(state, campaign), false); // Day is still 1; finaleMinDay is 4
  state.clock.day = 4;
  assert.equal(core.isSummitAvailable(state, campaign), true);
});

test('campaign events: resolve effects, flags, trigger once, summit availability gating', () => {
  const state = freshState({ tension: 50, reputation: 50 });
  state.events.triggered = [];
  // Not yet at 3 sessions.
  assert.equal(core.availableCampaignEvents(state, campaign).length, 0);
  state.clock = { day: 2, hour: 12 };
  state.sessions = { c1: { s1: { completed: true }, s2: { completed: true }, s3: { completed: true } } };
  let events = core.availableCampaignEvents(state, campaign);
  assert.deepEqual(events.map((e) => e.id), ['e1']);
  assert.equal(core.isSummitAvailable(state, campaign), false);
  const visible = core.visibleCampaignOptions(events[0], state);
  assert.equal(visible.length, 3);
  const res = core.resolveEventOption(state, campaign, 'e1', 2); // aggressive +14 tension
  assert.equal(res.ok, true);
  assert.equal(state.tension, 64);
  assert.ok(state.events.triggered.includes('e1'));
  assert.ok(state.events.history.some((h) => h.id === 'e1' && h.optionIndex === 2));
  assert.ok(state.inbox.some((m) => m.kind === 'campaign' && /Dispatch resolved/.test(m.subject)));
  assert.equal(core.availableCampaignEvents(state, campaign).length, 0);
  // After 6 sessions, e2 appears; summit requires day >= 4 too.
  state.sessions.c1.s4 = { completed: true };
  state.sessions.c1.s5 = { completed: true };
  state.sessions.c1.s6 = { completed: true };
  events = core.availableCampaignEvents(state, campaign);
  assert.deepEqual(events.map((e) => e.id), ['e2']);
  assert.equal(core.isSummitAvailable(state, campaign), false); // day 2 < 4
  state.clock = { day: 4, hour: 9 };
  assert.equal(core.isSummitAvailable(state, campaign), true);
  // Conditional option in e2 is visible because calm_1? Not set yet; only 3 visible; set leader flag to see conditional 4th.
  assert.equal(core.visibleCampaignOptions(events[0], state).length, 3);
  state.globalFlags.push('vainola_wellbeing_pact');
  assert.equal(core.visibleCampaignOptions(events[0], state).length, 4);
  assert.equal(core.visibleCampaignOptions(events[0], state)[0].option.text, 'Use the accords');
});

test('war declaration: threshold + min sessions, one-time event, continues the game', () => {
  const state = freshState({ tension: 60 });
  state.clock = { day: 3, hour: 10 };
  state.sessions = { c1: { s1: { completed: true }, s2: { completed: true }, s3: { completed: true } } };
  let adv = core.advanceCampaign(state, campaign);
  assert.equal(adv.warStarted, false);
  assert.equal(state.war.active, false);
  state.tension = 78;
  adv = core.advanceCampaign(state, campaign);
  assert.equal(adv.warStarted, true);
  assert.equal(state.war.active, true);
  assert.equal(state.war.startedDay, 3);
  assert.ok(state.events.history.some((h) => h.id === 'war_declared'));
  assert.ok(state.inbox.some((m) => m.kind === 'campaign' && /WAR DECLARED/.test(m.subject)));
  const before = state.events.history.length;
  adv = core.advanceCampaign(state, campaign);
  assert.equal(adv.warStarted, false);
  assert.equal(state.events.history.length, before);
  // Fewer than warMinSessions cannot trigger war even with 100 tension.
  const state2 = freshState({ tension: 100 });
  assert.equal(core.advanceCampaign(state2, campaign).warStarted, false);
  assert.equal(state2.war.active, false);
});

test('summit choices and ending selection: peace paths', () => {
  // Accord of Accords ending
  const state = freshState({ reputation: 58, tension: 40 });
  state.clock = { day: 5, hour: 10 };
  state.sessions = { c1: { s1: { completed: true }, s2: { completed: true }, s3: { completed: true }, s4: { completed: true }, s5: { completed: true }, s6: { completed: true } } };
  state.globalFlags.push('vainola_wellbeing_pact');
  state.events.triggered.push('e1', 'e2');
  assert.equal(core.isSummitAvailable(state, campaign), true);
  const visible = core.visibleCampaignOptions(campaign.summit, state);
  assert.equal(visible.length, 4);
  const accordOption = visible.find((v) => v.option.globalFlags && v.option.globalFlags.includes('accord_of_accords'));
  assert.ok(accordOption);
  const res = core.resolveSummitOption(state, campaign, accordOption.index);
  assert.equal(res.ok, true);
  assert.equal(state.tension, 26);
  assert.equal(state.reputation, 63);
  assert.ok(state.globalFlags.includes('accord_of_accords'));
  assert.equal(res.ending.id, 'accord_of_accords');
  assert.equal(state.events.endingId, 'accord_of_accords');
  assert.equal(state.events.ended, true);
  assert.equal(state.events.summitDone, true);
  assert.equal(core.isSummitAvailable(state, campaign), false);
  // Common thread ending with high rep/low tension
  const st2 = freshState({ reputation: 70, tension: 30 });
  st2.clock = { day: 6, hour: 10 };
  st2.events.triggered.push('e1', 'e2');
  const r2 = core.resolveSummitOption(st2, campaign, 0);
  assert.equal(r2.ending.id, 'common_thread'); // rep 74, tension 21
  // Catch-all peace ending
  const st3 = freshState({ reputation: 30, tension: 70 });
  st3.events.triggered.push('e1', 'e2');
  const r3 = core.resolveSummitOption(st3, campaign, 3);
  assert.equal(r3.ending.id, 'fragile_orbit'); // tension 71 <= 76
  assert.equal(r3.warActive, false);
});

test('summit escalation can start a war; war endings resolve in order', () => {
  const state = freshState({ reputation: 60, tension: 75 });
  state.clock = { day: 5, hour: 10 };
  state.sessions = { c1: { s1: { completed: true }, s2: { completed: true }, s3: { completed: true }, s4: { completed: true }, s5: { completed: true }, s6: { completed: true } } };
  state.events.triggered.push('e1', 'e2');
  const res = core.resolveSummitOption(state, campaign, 2); // +16 tension
  assert.equal(res.warStarted, true);
  assert.equal(state.war.active, true);
  assert.equal(res.ending.id, 'ashes_and_aid'); // rep 58 >= 58
  assert.equal(state.events.ended, true);
  // War catch-all with lower reputation (war already active, as it would be during play).
  const st2 = freshState({ reputation: 30, tension: 80 });
  st2.clock = { day: 5, hour: 10 };
  st2.war = { active: true, startedDay: 2 };
  st2.events.triggered.push('e1', 'e2');
  const r2 = core.resolveSummitOption(st2, campaign, 0); // war stays active, rep 34, tension 71
  assert.equal(st2.war.active, true);
  assert.equal(r2.warStarted, false);
  assert.equal(r2.ending.id, 'long_night');
  // chooseEnding without war prefers peace endings.
  const st3 = freshState({ reputation: 80, tension: 20 });
  assert.equal(core.chooseEnding(st3, campaign).id, 'common_thread');
});

test('campaign summit effects and ziki rewards are applied', () => {
  const state = freshState({ reputation: 50, tension: 40, ziki: 100 });
  state.events.triggered.push('e1', 'e2');
  const res = core.resolveSummitOption(state, campaign, 0);
  assert.equal(state.ziki, 120);
  assert.equal(state.reputation, 54);
  assert.equal(state.tension, 31);
  assert.equal(res.applied.ziki, 20);
  assert.ok(state.events.history.some((h) => h.id === 'summit'));
});

test('role changes: applyUnlockWave only activates enabled roles and catches up later', () => {
  const state = freshState({ roles: ['family_counselling'] });
  core.initGameState(state, { clients, planets, config: gameConfig, campaign });
  assert.deepEqual(state.activeClients.sort(), ['c1', 'c4']);
  // Enable couples role and call wave/ensure like settings save does: no clients unlocked yet until next session wave or explicit call.
  state.settings.roles = ['family_counselling', 'couples_counselling'];
  const added = core.applyUnlockWave(state, clients, planets, 2);
  // wave 1: each planet already has one active enabled family client; nothing new.
  assert.deepEqual(added, []);
  // After two sessions, wave 2: p1 adds c2 (family); p2 already has c4 enabled active count 1 < 2 -> activates c3? order is c4, c5, then c3 clients list order: c3 is p2 couples, before c4/c5 in clients array!
  const state2 = freshState({ roles: ['family_counselling', 'couples_counselling'] });
  core.initGameState(state2, { clients, planets, config: gameConfig, campaign });
  // p1 activates c1 (first enabled), p2 activates c3 (first enabled in array).
  assert.deepEqual(state2.activeClients.sort(), ['c1', 'c3']);
  state2.sessions = { c1: { s1: { completed: true }, s2: { completed: true } } };
  const added2 = core.applyUnlockWave(state2, clients, planets, 2);
  // p1 adds c2; p2 already has c3 active/enabled (count 1) and adds the next enabled client, c4.
  assert.deepEqual(added2.sort(), ['c2', 'c4']);
  assert.equal(added2.length, 2);
  assert.ok(added2.includes('c2'));
  assert.ok(added2.includes('c4'));
});

// ---------------------------------------------------------------------------
// v2 tests: half-hour time, 30/60-minute meetings (5/10 exchanges), travel routes,
// none-of-these-times / custom proposals / rebooking, client feedback, old-save compatibility
// ---------------------------------------------------------------------------

const extModules = Array.from({ length: 10 }, (_, i) => ({
  id: `ext_${i}`,
  text: `Let us look more closely at {wish} and {need} (module ${i}).`,
  options: [
    { text: 'Explore that together with curiosity.', quality: 'best', score: 4, method: 'Exploration', effects: { trust: 1, needs: 1 }, feedback: 'Keeps the client in charge.' },
    { text: 'Offer a gentle reflection.', quality: 'good', score: 2, method: 'Reflection', effects: { trust: 1 }, feedback: 'Helpful and respectful.' },
    { text: 'Change the subject to paperwork.', quality: 'mixed', score: 0, method: 'Procedural shift', effects: {}, feedback: 'Neutral but off-focus.' },
    { text: 'Tell them what to do.', quality: 'poor', score: -2, method: 'Directing', effects: { trust: -2, motivation: -1 }, feedback: 'Removes choice.' }
  ]
}));

test('v2: 30-minute meeting uses exactly 5 exchanges and 60-minute meeting uses 10', () => {
  for (const [durationMin, expected] of [[30, 5], [60, 10]]) {
    const state = bootGame();
    const client = clients[0];
    const session = client.sessions[0];
    const slot = { day: 2, hour: 10 };
    state.requests['c1:s1'].offered = [slot, { day: 3, hour: 10 }, { day: 4, hour: 10 }];
    assert.equal(core.bookRequest(state, 'c1:s1', slot, durationMin, gameConfig).ok, true);
    assert.equal(state.requests['c1:s1'].durationMin, durationMin);
    state.clock = { day: 2, hour: 10 };
    state.currentPlanetId = 'p1';
    const started = core.startMeeting(state, client, session, { clients, config: gameConfig, extensions: extModules });
    assert.equal(started.ok, true);
    assert.equal(started.durationMin, durationMin);
    const live = state.activeSession.live;
    assert.equal(live.durationMin, durationMin);
    assert.equal(live.targetExchanges, expected);
    assert.equal(live.extensionQueue.length, expected);
    assert.ok(!/module 0/.test(live.transcript[0].text), 'base opening text should be unchanged');
    core.autoCompleteDialogue(state, client, session, live, { scale: 0.5 });
    assert.equal(live.decisionCount, expected, `${durationMin}min should have ${expected} exchanges`);
    assert.equal(live.atEnd, true);
    const finalNode = core.getDialogueNode(session, live);
    assert.ok(finalNode && finalNode.end === true, 'meeting should finish at the original closing node');
    assert.equal(live.transcript[live.transcript.length - 1].speaker, 'client', 'conversation closes with the client speaking');
    // placeholders resolved in extension text
    const extNode = live.transcript.find((e) => e.type === 'node' && /module/.test(e.text));
    assert.ok(extNode && !/\{wish\}|\{need\}/.test(extNode.text), 'placeholders should be filled from client data');
    // completing a 30-min meeting advances 30 minutes; 60-min advances 1 hour
    const picked = core.autoFillDocumentation(session, miniBank, 0.6);
    const res = core.completeSession(state, client, session, live, { picked, ideas: 'x', bank: miniBank, config: gameConfig, skipped: true, clients });
    assert.equal(res.record.durationMin, durationMin);
    if (durationMin === 30) assert.deepEqual(state.clock, { day: 2, hour: 10.5 });
    else assert.deepEqual(state.clock, { day: 2, hour: 11 });
    assert.ok(res.record.caseworkPct <= 45 && res.record.documentationPct <= 45);
  }
});

test('v2: autoResolveDialogue honours durationMin and extension modules', () => {
  const state = freshState();
  const client = clients[0];
  const live = core.autoResolveDialogue(state, client, client.sessions[1], { scale: 1, durationMin: 30, extensions: extModules });
  assert.equal(live.decisionCount, 5);
  assert.equal(live.skipped, true);
  assert.equal(live.durationMin, 30);
  assert.ok(live.extensionQueue.some((n) => n.id.startsWith('__ext_')));
});

test('v2: half-hour clock steps, endDay at 16:30 and slotFit/duration boundaries', () => {
  const state = bootGame();
  state.clock = { day: 1, hour: 16 };
  core.advanceTime(state, 0.5, { clients, config: gameConfig });
  assert.deepEqual(state.clock, { day: 1, hour: 16.5 });
  assert.equal(core.formatHour(state.clock.hour), '16:30');
  core.advanceTime(state, 0.5, { clients, config: gameConfig });
  assert.deepEqual(state.clock, { day: 2, hour: 9 });
  state.clock = { day: 2, hour: 16.5 };
  const res = core.endDay(state, { clients, config: gameConfig });
  assert.deepEqual(state.clock, { day: 3, hour: 9 });
  assert.equal(res.daysPassed, 1);
  assert.equal(core.slotFitsDuration({ hour: 16.5 }, 30, gameConfig), true);
  assert.equal(core.slotFitsDuration({ hour: 16.5 }, 60, gameConfig), false);
  assert.equal(core.slotFitsDuration({ hour: 16 }, 60, gameConfig), true);
  assert.equal(core.slotFitsDuration({ hour: 15.5 }, 60, gameConfig), true);
});

test('v2: booking validates 30/60-minute fit, including custom 16:30 slot', () => {
  const state = bootGame();
  const req = state.requests['c1:s1'];
  req.offered.push({ day: 2, hour: 16.5 });
  const long = core.bookRequest(state, 'c1:s1', { day: 2, hour: 16.5 }, 60, gameConfig);
  assert.equal(long.ok, false);
  assert.equal(long.reason, 'duration_does_not_fit');
  assert.equal(state.requests['c1:s1'].status, 'pending');
  const short = core.bookRequest(state, 'c1:s1', { day: 2, hour: 16.5 }, 30, gameConfig);
  assert.equal(short.ok, true);
  assert.deepEqual(state.requests['c1:s1'].booked, { day: 2, hour: 16.5 });
  assert.equal(state.requests['c1:s1'].durationMin, 30);
});

test('v2: different travel times per route; missing routes fall back', () => {
  const routes = { routes: [{ from: 'p1', to: 'p2', hours: 2.5 }] };
  assert.equal(core.getTravelHours('p1', 'p2', routes, gameConfig), 2.5);
  assert.equal(core.getTravelHours('p2', 'p1', routes, gameConfig), 2.5);
  assert.equal(core.getTravelHours('p1', 'p2', null, gameConfig), 1);
  const state = bootGame();
  state.clock = { day: 1, hour: 9 };
  state.currentPlanetId = 'p1';
  const res = core.travelTo(state, 'p2', { clients, config: gameConfig, routes });
  assert.equal(res.hours, 2.5);
  assert.deepEqual(state.clock, { day: 1, hour: 11.5 });
  assert.equal(state.currentPlanetId, 'p2');
  // A 2.5-hour journey leaves every intermediate half-hour: two bookings along the way are missed.
  const st2 = bootGame();
  st2.requests['c1:s1'].offered = [{ day: 2, hour: 10 }, { day: 3, hour: 9 }, { day: 4, hour: 9 }];
  st2.requests['c4:s1'].offered = [{ day: 2, hour: 11.5 }, { day: 3, hour: 9 }, { day: 4, hour: 9 }];
  assert.equal(core.bookRequest(st2, 'c1:s1', { day: 2, hour: 10 }, 30, gameConfig).ok, true);
  assert.equal(core.bookRequest(st2, 'c4:s1', { day: 2, hour: 11.5 }, 30, gameConfig).ok, true);
  st2.clock = { day: 2, hour: 10 };
  st2.currentPlanetId = 'p1';
  const res2 = core.travelTo(st2, 'p2', { clients, config: gameConfig, routes });
  assert.equal(res2.missed.length, 2, 'leaving 10:00 and 11:30 slots should miss both bookings');
  assert.equal(st2.requests['c1:s1'].status, 'pending');
  assert.equal(st2.requests['c4:s1'].status, 'pending');
});

test('v2: askForMoreTimes sets waiting state and delivers new offers after an hour', () => {
  const state = bootGame();
  state.clock = { day: 1, hour: 9 };
  const beforeOffers = core.generateOffers(state, clients[0], clients[0].sessions[0], gameConfig.clock.meetingHours, 1, 0, 0);
  const res = core.askForMoreTimes(state, 'c1:s1', gameConfig, clients);
  assert.equal(res.ok, true);
  assert.equal(state.requests['c1:s1'].awaitingNewTimes, true);
  assert.deepEqual(res.reofferAt, { day: 1, hour: 10 });
  assert.equal(core.bookRequest(state, 'c1:s1', state.requests['c1:s1'].offered[0]).reason, 'awaiting_times');
  assert.ok(state.inbox.some((m) => m.template === 'inbox.moreTimesAck'));
  // Waiting 30 min is not enough
  core.advanceTime(state, 0.5, { clients, config: gameConfig });
  assert.equal(state.requests['c1:s1'].awaitingNewTimes, true);
  // Another 30 min reaches Day 1, 10:00 -> new offers + inbox message
  core.advanceTime(state, 0.5, { clients, config: gameConfig });
  assert.equal(state.requests['c1:s1'].awaitingNewTimes, false);
  assert.equal(state.requests['c1:s1'].reofferAt, null);
  assert.equal(state.requests['c1:s1'].offersRevision, 1);
  assert.equal(state.requests['c1:s1'].offered.length, 3);
  assert.ok(state.requests['c1:s1'].offered.every((s) => s.day >= 2));
  assert.notDeepEqual(state.requests['c1:s1'].offered, beforeOffers);
  assert.ok(state.inbox.some((m) => m.template === 'inbox.moreTimes'));
  // The refreshed request can now be booked.
  assert.equal(core.bookRequest(state, 'c1:s1', state.requests['c1:s1'].offered[0], 30, gameConfig).ok, true);
});

test('v2: pending offers do not refresh while waiting for a client reply', () => {
  const state = bootGame();
  core.askForMoreTimes(state, 'c1:s1', gameConfig, clients);
  const old = state.requests['c1:s1'].offered.map((s) => ({ ...s }));
  core.advanceTime(state, 0.5, { clients, config: gameConfig });
  assert.deepEqual(state.requests['c1:s1'].offered, old);
});

test('v2: proposeCustomTimes accepts the first valid proposal, reports conflicts, stores message', () => {
  const state = bootGame();
  state.clock = { day: 1, hour: 9 };
  // occupied slot to test conflict reporting
  const conflictSlot = { day: 2, hour: 10 };
  state.requests['c4:s1'].offered = [conflictSlot, { day: 2, hour: 11 }, { day: 3, hour: 9 }];
  assert.equal(core.bookRequest(state, 'c4:s1', conflictSlot, 30, gameConfig).ok, true);
  const slots = [
    { day: 1, hour: 9 }, // past/current -> invalid
    { day: 2, hour: 16.5 }, // too late for 60 min -> invalid for duration 60
    { day: 2, hour: 10 }, // valid, conflict with c4
    { day: 2, hour: 12 } // later valid
  ];
  const res = core.proposeCustomTimes(state, 'c1:s1', slots, 60, gameConfig, clients);
  assert.equal(res.ok, true);
  assert.deepEqual(res.slot, { day: 2, hour: 10 });
  assert.deepEqual(res.conflicts, ['c4:s1']);
  assert.equal(state.requests['c1:s1'].status, 'booked');
  assert.equal(state.requests['c1:s1'].custom, true);
  assert.equal(state.requests['c1:s1'].durationMin, 60);
  assert.ok(state.inbox.some((m) => m.template === 'inbox.customAccepted' && m.clientId === 'c1'));
  // No valid proposals -> rejected, request stays pending
  const st2 = bootGame();
  const bad = core.proposeCustomTimes(st2, 'c1:s1', [{ day: 1, hour: 9 }, { day: 2, hour: 16.5 }], 60, gameConfig, clients);
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'no_valid_proposal');
  assert.equal(st2.requests['c1:s1'].status, 'pending');
  // Empty / non-array proposals rejected
  assert.equal(core.proposeCustomTimes(st2, 'c1:s1', [], 30, gameConfig, clients).ok, false);
});

test('v2: rebookRequest moves a booked appointment to another offered slot', () => {
  const state = bootGame();
  const req = state.requests['c1:s1'];
  req.offered = [{ day: 2, hour: 9 }, { day: 2, hour: 13.5 }, { day: 3, hour: 16 }];
  assert.equal(core.bookRequest(state, 'c1:s1', { day: 2, hour: 9 }, 60, gameConfig).ok, true);
  const res = core.rebookRequest(state, 'c1:s1', { day: 2, hour: 13.5 }, null, gameConfig);
  assert.equal(res.ok, true);
  assert.deepEqual(state.requests['c1:s1'].booked, { day: 2, hour: 13.5 });
  assert.equal(state.requests['c1:s1'].durationMin, 60);
  assert.equal(core.rebookRequest(state, 'c1:s1', { day: 2, hour: 13.5 }, null, gameConfig).reason, 'same_slot');
  // A 60-minute meeting cannot be rebooked to an unfitting 16:30 custom slot even if offered manually
  state.requests['c1:s1'].offered.push({ day: 3, hour: 16.5 });
  assert.equal(core.rebookRequest(state, 'c1:s1', { day: 3, hour: 16.5 }, null, gameConfig).reason, 'duration_does_not_fit');
  // Moving to a time that overlaps another booking reports the conflict
  state.requests['c4:s1'].offered = [{ day: 2, hour: 9 }, { day: 2, hour: 12 }, { day: 2, hour: 14 }];
  assert.equal(core.bookRequest(state, 'c4:s1', { day: 2, hour: 9 }, 30, gameConfig).ok, true);
  const res2 = core.rebookRequest(state, 'c1:s1', { day: 2, hour: 9 }, null, gameConfig);
  assert.equal(res2.ok, true);
  assert.deepEqual(res2.conflicts, ['c4:s1']);
  assert.deepEqual(state.requests['c1:s1'].booked, { day: 2, hour: 9 });
});

test('v2: client feedback before recording gives quote params, outcome and 3-4 doc hints', () => {
  const state = freshState();
  const client = { ...clients[0], situation: { ...clients[0].situation, wishes: ['sleep better'], serviceNeeds: ['a sleep routine'] } };
  core.ensureClientState(state, client);
  const s1 = client.sessions[0];
  const best = core.startDialogue(state, client, s1);
  core.stepDialogue(state, client, s1, best, 0);
  core.stepDialogue(state, client, s1, best, 0);
  core.stepDialogue(state, client, s1, best, 0);
  const fb = core.buildClientFeedback(client, s1, best, { config: gameConfig });
  assert.equal(fb.outcome, 'strong');
  assert.equal(fb.caseworkPct, 100);
  assert.equal(fb.key, 'feedback.strong');
  assert.deepEqual(fb.params, { wish: 'sleep better', need: 'a sleep routine', strength: 'my strengths' });
  assert.ok(fb.hints.length >= 3 && fb.hints.length <= 4, `expected 3-4 hints, got ${fb.hints.length}`);
  assert.equal(new Set(fb.hints.map((h) => h.id)).size, fb.hints.length);
  for (const h of fb.hints) assert.ok(['bio', 'psych', 'social'].includes(h.section) && h.category && h.id);
  assert.equal(new Set(fb.hints.map((h) => h.section)).size, 3, 'hints should cover all three sections when available');
  // Weak path -> still 3-4 hints and poor/mixed feedback
  const poor = core.startDialogue(state, client, s1);
  core.stepDialogue(state, client, s1, poor, 3);
  core.stepDialogue(state, client, s1, poor, 3);
  core.stepDialogue(state, client, s1, poor, 3);
  const fbPoor = core.buildClientFeedback(client, s1, poor, { config: gameConfig });
  assert.ok(['poor', 'mixed'].includes(fbPoor.outcome));
  assert.ok(fbPoor.hints.length >= 3);
});

test('v2: ensureRequests messages carry template metadata for client requests', () => {
  const state = bootGame();
  const msg = state.inbox.find((m) => m.kind === 'request' && m.clientId === 'c1');
  assert.ok(msg);
  assert.equal(msg.template, 'inbox.request');
  assert.equal(msg.params.clientId, 'c1');
  assert.equal(msg.params.sessionId, 's1');
  assert.equal(msg.params.title, 'Meeting s1');
  assert.equal(msg.params.slots.length, 3);
  assert.equal(msg.from, 'Client c1');
  const req = state.requests['c1:s1'];
  assert.equal(req.awaitingNewTimes, false);
  assert.equal(req.durationMin, null);
  assert.equal(req.offersRevision, 0);
});

test('v2: old v1 saves hydrate with defaults and old active dialogue still finishes', () => {
  const oldSave = {
    version: 1, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z',
    player: { name: 'Old Timer', speciesName: 'Starling', creature: { body: 'orb', limbs: 'stubby', eyes: 'button', mouth: 'soft', pattern: 'spots', primary: '#8fd3ff', secondary: '#7c5cff', accent: '#ffd166', size: 1, stretch: 1, clothes: null, accessory: null }, ship: { hull: 'saucer', paint: 'aurora', part: null } },
    settings: { roles: ['family_counselling'], musicVolume: 0.3, sfxVolume: 0.6, textSpeed: 'normal', reducedMotion: false },
    clock: { day: 2, hour: 9 }, currentPlanetId: 'p1', ziki: 77, reputation: 46, tension: 33,
    war: { active: false, startedDay: null },
    hidden: { c1: { trust: 40, needs: 55, risk: 35, motivation: 50, resources: 50, extraOld: 1 } },
    clientFlags: { c1: ['warm'] }, globalFlags: [], activeClients: ['c1'],
    sessions: {}, requests: { 'c1:s1': { clientId: 'c1', sessionId: 's1', status: 'booked', offered: [{ day: 2, hour: 9 }, { day: 3, hour: 10 }, { day: 4, hour: 11 }], booked: { day: 2, hour: 9 }, createdDay: 1, missedCount: 0 } },
    activeSession: { clientId: 'c1', sessionId: 's1', requestKey: 'c1:s1', live: { clientId: 'c1', sessionId: 's1', nodeId: 'n2', transcript: [{ type: 'node', nodeId: 'n1', speaker: 'client', text: 'old' }, { type: 'choice', speaker: 'player', text: 'old choice' }, { type: 'node', nodeId: 'n2', speaker: 'client', text: 'old node' }], choices: [{ node: 'n1', option: 0, text: 'old', score: 4, quality: 'best', method: 'x', feedback: 'y', next: 'n2', effectsApplied: { hidden: { trust: 8 }, reputation: 0, tension: 0, ziki: 0 }, scale: 1, flags: ['warm'] }], rawScore: 4, minPossible: -3, maxPossible: 4, decisionCount: 1, optionZiki: 0, flagsSet: ['warm'], ended: false, atEnd: false }, skipped: false, pendingDoc: false, docPicked: null, docIdeas: '', startedDay: 2, startedHour: 9 },
    inbox: [{ id: 'msg_1', day: 1, hour: 9, from: 'Old Sender', subject: 'Old subject', body: 'Old body', read: false, kind: 'system' }],
    nextMsgId: 2, events: { triggered: [], history: [], summitDone: false, endingId: null, ended: false }, ownedCosmetics: ['eyes_star'], recordIds: ['c1:s0'], quiz: { answered: { q1: { correct: true } }, streak: 2, bestStreak: 3, totalCorrect: 1, totalAnswered: 1, zikiEarned: 5 }
  };
  const imported = importSave(JSON.stringify(oldSave), gameConfig);
  assert.equal(imported.player.name, 'Old Timer');
  assert.equal(imported.player.creature.eyeSpacing, 27);
  assert.equal(imported.player.creature.eyeHeight, -16);
  assert.equal(imported.player.creature.clothesOffsetX, 0);
  assert.equal(imported.player.creature.clothesOffsetY, 0);
  assert.equal(imported.player.creature.clothesScale, 1);
  assert.equal(imported.clock.hour, 9);
  assert.equal(imported.requests['c1:s1'].durationMin, null);
  assert.equal(imported.requests['c1:s1'].awaitingNewTimes, false);
  assert.equal(imported.requests['c1:s1'].offersRevision, 0);
  assert.equal(imported.activeSession.startedHour, 9);
  assert.ok(imported.inbox[0].subject === 'Old subject');
  // Resume old live dialogue: no targetExchanges / extensionQueue -> natural end, no crash
  const live = imported.activeSession.live;
  assert.equal(core.getDialogueNode(clients[0].sessions[0], live).text, 'Things have been hard at home.');
  assert.equal(live.targetExchanges, undefined);
  // old leftover option ziki etc. Step to n3 and END with target still Infinity
  core.stepDialogue(imported, clients[0], clients[0].sessions[0], live, 0);
  core.stepDialogue(imported, clients[0], clients[0].sessions[0], live, 0);
  assert.equal(live.ended, true);
  assert.equal(live.decisionCount, 3);
  // Old pending/booked request flows still work with new functions (book missing duration -> normalized)
  assert.equal(core.canStartSession(imported, clients[0], clients[0].sessions[0], gameConfig).reason, 'busy'); // activeSession exists
  // Old modals / events arrays untouched; hydrateSave accepted it.
  assert.deepEqual(imported.ownedCosmetics, ['eyes_star']);
});

// Report
const total = passed + failures.length;
if (failures.length) {
  console.error(`\n${failures.length} of ${total} tests failed.`);
  process.exit(1);
}
console.log(`\n✓ All ${total} core tests passed.`);
