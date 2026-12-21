// Content + engine integration simulation against the real data files.
// Plays through every role solo to an ending, and plays every client/session once with all roles enabled.
// Run: node scripts/test-content.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as core from '../src/core.js';
import { createNewSave, defaultSettings, DEFAULT_CREATURE, DEFAULT_SHIP } from '../src/state.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (rel) => JSON.parse(readFileSync(join(ROOT, 'data', rel), 'utf8'));

const config = read('game.json');
const roles = read('roles.json').roles;
const planets = read('planets.json').planets;
const campaign = read('campaign.json');
const bank = read('documentation.json');
const extensions = (read('extensions.json').modules || []);
const index = read('cases/index.json');
const clients = index.files.map((f) => read(`cases/${f}`));
const clientById = new Map(clients.map((c) => [c.id, c]));
const planetById = new Map(planets.map((p) => [p.id, p]));

function makeState(roleIds) {
  const settings = { ...defaultSettings(config), roles: roleIds };
  const state = createNewSave({
    player: { name: 'Sim', speciesName: 'Testling', creature: { ...DEFAULT_CREATURE }, ship: { ...DEFAULT_SHIP } },
    settings,
    config
  });
  state.clock = { day: 1, hour: 9 };
  state.currentPlanetId = config.start.planetId;
  core.initGameState(state, { clients, planets, config, campaign, playerName: 'Sim' });
  return state;
}

function bestDialogue(state, client, session, { skipped = false } = {}) {
  const live = core.startDialogue(state, client, session);
  let guard = 0;
  while (guard++ < 30) {
    if (live.ended) break;
    const node = session.nodes[live.nodeId];
    if (!node || node.end) {
      live.atEnd = true;
      break;
    }
    const visible = core.visibleOptions(node, core.buildContext(state, client));
    if (!visible.length) { live.atEnd = true; break; }
    let bestPos = 0;
    for (let i = 1; i < visible.length; i++) {
      // Pick highest score; on ties prefer the option listed first.
      if ((visible[i].option.score || 0) > (visible[bestPos].option.score || 0)) bestPos = i;
    }
    const res = core.stepDialogue(state, client, session, live, bestPos, { scale: skipped ? 0.5 : 1 });
    if (!res.ok) throw new Error(`step failed: ${client.id}/${session.id} node ${live.nodeId}: ${res.error}`);
    if (res.ended) break;
    const next = session.nodes[live.nodeId];
    if (!next || next.end) { live.atEnd = true; break; }
  }
  live.atEnd = true;
  live.skipped = skipped;
  return live;
}

function resolvePendingEvents(state, log) {
  let guard = 0;
  while (guard++ < 30) {
    const pending = core.availableCampaignEvents(state, campaign);
    if (!pending.length) break;
    const ev = pending[0];
    const opts = core.visibleCampaignOptions(ev, state);
    // Pick the option that lowers tension the most (and improves reputation on ties).
    let best = opts[0];
    const scoreOf = (o) => (o.option.effects?.tension ?? 0) * 2 - (o.option.effects?.reputation ?? 0);
    for (const o of opts) if (scoreOf(o) < scoreOf(best)) best = o;
    const res = core.resolveEventOption(state, campaign, ev.id, best.index);
    if (!res.ok) throw new Error(`event resolution failed: ${ev.id}`);
    log.push(`dispatch ${ev.id} -> option ${best.index} (tension now ${state.tension}, war=${state.war.active})`);
  }
}

function playSession(state, client, session, { skipped = false, log = [], durationMin = null } = {}) {
  const key = core.requestKey(client.id, session.id);
  const req = state.requests[key];
  if (!req) throw new Error(`missing request for ${key} before play`);
  const dur = durationMin === 30 || durationMin === 60 ? durationMin : core.normalizeSessionDuration(session, config);
  // Move the clock to the request's booked slot? For simulation, book and start properly.
  const slot = req.offered.find((s) => core.slotFitsDuration(s, dur, config)) || req.offered[0];
  const book = core.bookRequest(state, key, slot, dur, config);
  assert.equal(book.ok, true, `book failed ${key}: ${book.reason}`);
  // Travel to the client's planet and wait until the slot (this also exercises missed handling / refresh).
  const guard = 0;
  state.clock = { day: slot.day, hour: slot.hour };
  state.currentPlanetId = client.planetId;
  const started = core.startMeeting(state, client, session, { clients, config, extensions });
  assert.equal(started.ok, true, `start failed ${key}: ${started.reason}`);
  assert.equal(started.durationMin, dur);
  const finalLive = state.activeSession.live;
  if (skipped) {
    core.autoCompleteDialogue(state, client, session, finalLive, { scale: 0.5 });
  } else {
    let g = 0;
    while (g++ < 30) {
      if (finalLive.ended) break;
      const node = core.getDialogueNode(session, finalLive);
      if (!node || node.end) { finalLive.atEnd = true; break; }
      const visible = core.visibleOptions(node, core.buildContext(state, client));
      let bestPos = 0;
      for (let i = 1; i < visible.length; i++) if ((visible[i].option.score || 0) > (visible[bestPos].option.score || 0)) bestPos = i;
      const res = core.stepDialogue(state, client, session, finalLive, bestPos, { scale: 1 });
      if (!res.ok) throw new Error(`step failed ${key}: ${res.error}`);
      if (res.ended) break;
    }
    finalLive.atEnd = true;
    finalLive.skipped = false;
  }
  assert.equal(finalLive.decisionCount, core.sessionTargetExchanges(dur), `${key}: ${dur}-minute meeting should have ${core.sessionTargetExchanges(dur)} exchanges, got ${finalLive.decisionCount}`);
  const picked = core.autoFillDocumentation(session, bank, skipped ? 0.6 : 1);
  const ideas = 'Simulated reflection: noted what mattered and what to follow up.';
  const res = core.completeSession(state, client, session, finalLive, { picked, ideas, bank, config, skipped, clients });
  assert.equal(res.ok, true);
  assert.equal(state.activeSession, null, 'completeSession should clear activeSession');
  const pipeline = core.postSessionPipeline(state, { clients, planets, config, campaign });
  resolvePendingEvents(state, log);
  return { res, pipeline };
}

function advanceToDay(state, day) {
  let guard = 0;
  while (state.clock.day < day && guard++ < 60) core.endDay(state, { clients, config });
}

// ---------------------------------------------------------------------------
// 1) Every role can be played solo through a full campaign to an ending.
// ---------------------------------------------------------------------------
console.log('Social Spacellor — content/integration simulation');
const endingByRole = {};
for (const role of roles) {
  const log = [];
  const state = makeState([role.id]);
  let guard = 0;
  while (core.countCompletedSessions(state) < campaign.finaleMinSessions && guard++ < 80) {
    const pendingKeys = Object.entries(state.requests).filter(([, r]) => r.status === 'pending');
    if (!pendingKeys.length) throw new Error(`Solo role ${role.id} ran out of pending requests after ${core.countCompletedSessions(state)} sessions`);
    const [key, req] = pendingKeys[0];
    const client = clientById.get(req.clientId);
    const session = client.sessions.find((s) => s.id === req.sessionId);
    // Alternate 30-minute (5 exchanges) and 60-minute (10 exchanges) meetings so both paths are exercised.
    playSession(state, client, session, { log, durationMin: (guard % 3 === 1) ? 60 : 30 });
    // Resolve war modal state silently for simulation.
    state.meta.warModalSeen = true;
  }
  advanceToDay(state, campaign.finaleMinDay);
  assert.ok(core.countCompletedSessions(state) >= campaign.finaleMinSessions, `${role.id}: not enough sessions`);
  assert.equal(core.isSummitAvailable(state, campaign), true, `${role.id}: summit should be available`);
  const opts = core.visibleCampaignOptions(campaign.summit, state);
  // Pick the most tension-reducing, reputation-positive option (usually the accord option if visible).
  let best = opts[0];
  const scoreOf = (o) => (o.option.effects?.tension ?? 0) * 2 - (o.option.effects?.reputation ?? 0);
  for (const o of opts) if (scoreOf(o) < scoreOf(best)) best = o;
  const summit = core.resolveSummitOption(state, campaign, best.index);
  assert.equal(summit.ok, true);
  assert.ok(summit.ending && summit.ending.id, `${role.id}: no ending resolved`);
  endingByRole[role.id] = { ending: summit.ending.id, sessions: core.countCompletedSessions(state), activeClients: state.activeClients.length, war: state.war.active, tension: state.tension, reputation: state.reputation, ziki: state.ziki, log };
  console.log(`  ✓ solo ${role.id.padEnd(22)} → sessions ${core.countCompletedSessions(state)}, ending "${summit.ending.id}", war=${state.war.active}, rep=${state.reputation}, tension=${state.tension}, ziki=${state.ziki}`);
}

// ---------------------------------------------------------------------------
// 2) With all roles enabled, every client and every session can be completed.
// ---------------------------------------------------------------------------
const state = makeState(roles.map((r) => r.id));
const log = [];
let guard = 0;
let skippedCount = 0;
const expectedSessions = clients.reduce((n, c) => n + c.sessions.length, 0);
while (guard++ < 200) {
  const pendingKeys = Object.entries(state.requests).filter(([, r]) => r.status === 'pending');
  if (!pendingKeys.length) {
    const completed = core.countCompletedSessions(state);
    if (completed >= expectedSessions) break;
    // New clients can still be unlocked by the next wave.
    const added = core.applyUnlockWave(state, clients, planets, campaign.unlockEverySessions);
    const made = core.ensureRequests(state, clients, config);
    if (!added.length && !made.length) break;
    continue;
  }
  const [key, req] = pendingKeys[0];
  const client = clientById.get(req.clientId);
  const session = client.sessions.find((s) => s.id === req.sessionId);
  // Every 7th session, let the borzoi do the work (tests skip flow on real data too).
  const useSkip = skippedCount < 6 && guard % 13 === 0;
  playSession(state, client, session, { skipped: useSkip, log, durationMin: (guard % 4 === 1) ? 60 : 30 });
  if (useSkip) skippedCount++;
  state.meta.warModalSeen = true;
}
const completed = core.countCompletedSessions(state);
assert.equal(completed, expectedSessions, `All-roles playthrough completed ${completed}/${expectedSessions} sessions`);
assert.equal(state.activeClients.length, clients.length, `Expected all ${clients.length} clients to unlock, got ${state.activeClients.length}`);
for (const client of clients) {
  for (const session of client.sessions) {
    const rec = state.sessions[client.id]?.[session.id];
    assert.ok(rec && rec.completed, `Missing record ${client.id}:${session.id}`);
    if (!rec.skipped) {
      assert.ok(rec.caseworkPct >= 85, `Best-path heuristic should score >=85 casework: ${client.id}:${session.id} = ${rec.caseworkPct}`);
      assert.equal(rec.documentationPct, 100, `All expected docs should score 100: ${client.id}:${session.id} = ${rec.documentationPct}`);
    } else {
      assert.ok(rec.caseworkPct <= config.scoring.borzoiCaseworkCap, `Skipped cap casework ${client.id}:${session.id}`);
      assert.ok(rec.documentationPct <= config.scoring.borzoiDocumentationCap, `Skipped cap docs ${client.id}:${session.id}`);
    }
    assert.ok(rec.ideas.length > 0);
    assert.ok(rec.outcomeText.length > 20);
  }
}
const leaderFlags = Object.values({
  vainola: 'vainola_wellbeing_pact', kryllos: 'kryllos_chorus_accord', thalassar: 'thalassar_dream_tide_treaty',
  ferrosol: 'ferrosol_safety_pact', epoch: 'epoch_unraveling_accord', prismara: 'prismara_tariff_truce'
});
const flagsEarned = leaderFlags.filter((f) => state.globalFlags.includes(f));
advanceToDay(state, campaign.finaleMinDay);
assert.equal(core.isSummitAvailable(state, campaign), true, 'All-roles playthrough: summit should be available');
const summitOpts = core.visibleCampaignOptions(campaign.summit, state);
const freeOpt = summitOpts.find((o) => o.option.globalFlags && o.option.globalFlags.includes('accord_of_accords')) || summitOpts[0];
const final = core.resolveSummitOption(state, campaign, freeOpt.index);
assert.ok(final.ok && final.ending && final.ending.id, 'Finale should resolve an ending');
console.log(`  ✓ all roles: ${completed}/${expectedSessions} sessions across ${state.activeClients.length} clients, ${skippedCount} borzoi-assisted`);
console.log(`  ✓ political accord flags earned on best paths: ${flagsEarned.length}/6 (${flagsEarned.join(', ')})`);
console.log(`  ✓ final ending "${final.ending.id}", war=${state.war.active}, tension=${state.tension}, reputation=${state.reputation}, ziki=${state.ziki}, globalFlags=${state.globalFlags.length}`);
console.log('\n✓ Content integration simulation passed.');
