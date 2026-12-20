// Boot, routing between title / creator / game, and shared context wiring.

import { loadGameData } from './data.js';
import {
  startMeeting,
  getRequest,
  canStartSession,
  initGameState
} from './core.js';
import {
  createNewSave,
  defaultSettings,
  loadFromStorage,
  saveToStorage,
  importSave,
  DEFAULT_CREATURE,
  DEFAULT_SHIP
} from './state.js';
import { installAudioUnlock, applyVolumes, startAmbient, sfx } from './audio.js';
import { renderTitle, destroyTitleBackground, setTitleReducedMotion } from './title.js';
import { renderCreator } from './creator.js';
import { renderShell, cleanupShell } from './shell.js';
import { openDevice, closeDevice, isDeviceOpen } from './device.js';
import { openSettings } from './settings.js';
import { openStudyOverlay } from './study.js';
import { openMeeting } from './casework.js';
import { openDocumentation } from './documentation.js';
import { openSummit, runCampaignFlow } from './campaign.js';
import { toast, openModal, clearNode } from './ui.js';
import { esc } from './art.js';

const ctx = {
  data: null,
  state: null,
  loadedSave: null,
  titleSettings: null,
  screen: 'title',
  view: 'planet',
  selectedPlanetId: null,
  guestMode: false,
  root: null
};

function rootEl() {
  return document.querySelector('#app');
}

function closeAllOverlays() {
  if (isDeviceOpen()) closeDevice({ refresh: false });
  for (const id of ['#overlay-root', '#device-root', '#campaign-root', '#meeting-root']) {
    const el = document.querySelector(id);
    if (el) clearNode(el);
  }
}

function applyMotionClass(reduced) {
  document.documentElement.classList.toggle('reduced-motion', Boolean(reduced));
}

// ---------------------------------------------------------------------------
// Persistence / context methods
// ---------------------------------------------------------------------------

ctx.save = function save() {
  if (ctx.guestMode || !ctx.state || !ctx.data) return;
  saveToStorage(ctx.state, ctx.data.config);
};

ctx.refresh = function refresh() {
  if (ctx.screen === 'game' && ctx.state && ctx.data) renderShell(ctx);
};

ctx.persistTitleSettings = function persistTitleSettings(newSettings) {
  if (!ctx.data) return;
  ctx.titleSettings = { ...ctx.titleSettings, ...newSettings, roles: [...newSettings.roles] };
  applyVolumes(ctx.titleSettings);
  applyMotionClass(ctx.titleSettings.reducedMotion);
  if (ctx.loadedSave) {
    ctx.loadedSave.settings = { ...ctx.loadedSave.settings, ...newSettings, roles: [...newSettings.roles] };
    saveToStorage(ctx.loadedSave, ctx.data.config);
  }
  if (ctx.screen === 'title') {
    setTitleReducedMotion(ctx.titleSettings.reducedMotion);
    renderTitleScreen();
  }
};

ctx.setMotionPreference = function setMotionPreference(reduced) {
  applyMotionClass(reduced);
};

ctx.openSettings = function openSettingsFromCtx(inGame = false) {
  openSettings(ctx, { inGame, onClose: () => {} });
};

ctx.openStudy = function openStudy(tab = 'quiz') {
  openStudyOverlay(ctx, { tab, onClose: () => {} });
};

ctx.openDevice = function openDeviceFromCtx(tab = 'home') {
  if (ctx.screen !== 'game' || !ctx.state) return;
  if (ctx.state.activeSession) {
    resumeActiveSession();
    return;
  }
  openDevice(ctx, tab);
};

ctx.openSummit = function openSummitFromCtx() {
  if (ctx.screen !== 'game' || !ctx.state) return;
  openSummit(ctx);
};

ctx.goTitle = function goTitle() {
  if (ctx.state && !ctx.guestMode) saveToStorage(ctx.state, ctx.data.config);
  closeAllOverlays();
  cleanupShell();
  destroyTitleBackground();
  ctx.state = null;
  ctx.guestMode = false;
  ctx.screen = 'title';
  ctx.view = 'planet';
  if (ctx.data) {
    ctx.loadedSave = loadFromStorage(ctx.data.config);
    if (ctx.loadedSave) {
      ctx.titleSettings = { ...ctx.titleSettings, ...ctx.loadedSave.settings, roles: [...ctx.loadedSave.settings.roles] };
      applyVolumes(ctx.titleSettings);
      applyMotionClass(ctx.titleSettings.reducedMotion);
    }
    renderTitleScreen();
  }
};

ctx.afterDebrief = function afterDebrief() {
  ctx.save();
  if (ctx.screen === 'game') renderShell(ctx);
  runCampaignFlow(ctx);
};

ctx.importSaveText = function importSaveText(text, { fromSettings = false } = {}) {
  if (!ctx.data) return false;
  try {
    const imported = importSave(text, ctx.data.config);
    closeAllOverlays();
    destroyTitleBackground();
    cleanupShell();
    ctx.loadedSave = imported;
    ctx.titleSettings = { ...ctx.titleSettings, ...imported.settings, roles: [...imported.settings.roles] };
    saveToStorage(imported, ctx.data.config);
    ctx.guestMode = false;
    sfx('success');
    toast(`Save imported. Welcome back, ${esc(imported.player.name)}.`, { type: 'success' });
    enterGame(imported);
    return true;
  } catch (err) {
    sfx('error');
    toast(err.message || 'Could not import that save.', { type: 'warn', duration: 5200 });
    return false;
  }
};

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function renderTitleScreen() {
  ctx.screen = 'title';
  destroyTitleBackground();
  cleanupShell();
  ctx.root.innerHTML = '';
  renderTitle(ctx.root, ctx);
}

ctx.continueGame = function continueGame() {
  if (!ctx.data) return;
  const save = loadFromStorage(ctx.data.config);
  if (!save) {
    ctx.loadedSave = null;
    toast('No saved commission was found in this browser.', { type: 'info' });
    renderTitleScreen();
    return;
  }
  ctx.loadedSave = save;
  ctx.titleSettings = { ...ctx.titleSettings, ...save.settings, roles: [...save.settings.roles] };
  enterGame(save);
};

ctx.startNewGame = function startNewGame() {
  const begin = () => openCreatorScreen();
  if (ctx.loadedSave) {
    openModal({
      title: 'Start a new commission?',
      icon: 'star',
      html: `<p>You already have a saved commission for <strong>${esc(ctx.loadedSave.player.name)}</strong> (Day ${ctx.loadedSave.clock.day}). Starting a new one will replace it in this browser when you finish the creator.</p><p class="muted">Want to keep the old one? Cancel and export it from Options first — or from the title screen.</p>`,
      buttons: [
        { text: 'Cancel', kind: 'btn-ghost' },
        { text: 'Create a new spacellor', kind: 'btn-primary', onClick: begin }
      ]
    });
  } else {
    begin();
  }
};

function openCreatorScreen() {
  ctx.screen = 'creator';
  destroyTitleBackground();
  cleanupShell();
  closeAllOverlays();
  ctx.root.innerHTML = '';
  const initial = {
    name: '',
    speciesName: '',
    creature: { ...DEFAULT_CREATURE, body: 'pear', eyes: 'lantern', pattern: 'stripes', clothes: 'scarf', primary: '#8fd3ff', secondary: '#7c5cff', accent: '#ffd166' },
    ship: { ...DEFAULT_SHIP, paint: 'aurora', part: 'dish' },
    settings: { roles: ctx.titleSettings ? ctx.titleSettings.roles : [] }
  };
  renderCreator(ctx.root, ctx, {
    initial,
    owned: [],
    mode: 'new',
    onDone: handleCreatorDone,
    onCancel: () => {
      ctx.screen = 'title';
      renderTitleScreen();
    }
  });
}

function handleCreatorDone({ player, settings }) {
  if (!ctx.data) return;
  const mergedSettings = {
    ...defaultSettings(ctx.data.config),
    ...(ctx.titleSettings || {}),
    ...settings,
    roles: [...settings.roles]
  };
  const state = createNewSave({ player, settings: mergedSettings, config: ctx.data.config });
  ctx.state = state;
  ctx.loadedSave = null;
  ctx.titleSettings = { ...ctx.titleSettings, ...mergedSettings, roles: [...mergedSettings.roles] };
  applyVolumes(state.settings);
  applyMotionClass(state.settings.reducedMotion);
  initGameState(state, {
    clients: ctx.data.clients,
    planets: ctx.data.planets,
    config: ctx.data.config,
    campaign: ctx.data.campaign,
    playerName: state.player.name
  });
  ctx.guestMode = false;
  ctx.screen = 'game';
  ctx.view = 'planet';
  ctx.selectedPlanetId = state.currentPlanetId;
  saveToStorage(state, ctx.data.config);
  startAmbient();
  renderShell(ctx);
  sfx('start');
  toast(`Welcome aboard, ${state.player.name}. Your first clients have sent appointment requests to your smart device.`, { type: 'success', duration: 5200 });
  // Give the player a helpful nudge into the device on a brand-new commission.
  setTimeout(() => {
    if (ctx.screen === 'game' && ctx.state === state && !ctx.state.activeSession && !isDeviceOpen()) {
      sfx('message');
      openDevice(ctx, 'home');
    }
  }, 1000);
}

function enterGame(state) {
  ctx.state = state;
  ctx.screen = 'game';
  ctx.guestMode = false;
  ctx.view = 'planet';
  ctx.selectedPlanetId = state.currentPlanetId;
  applyVolumes(state.settings);
  applyMotionClass(state.settings.reducedMotion);
  ctx.save();
  startAmbient();
  renderShell(ctx);
  if (resumeActiveSession()) return;
  // If a dispatch was waiting when the player saved and quit, show it now.
  setTimeout(() => {
    if (ctx.screen === 'game' && ctx.state === state && !ctx.state.activeSession && !isDeviceOpen()) runCampaignFlow(ctx);
  }, 500);
}

function resumeActiveSession() {
  const state = ctx.state;
  if (!state || !state.activeSession) return false;
  const act = state.activeSession;
  const client = ctx.data.clientById.get(act.clientId);
  const session = client && client.sessions.find((s) => s.id === act.sessionId);
  if (!client || !session || !act.live) {
    state.activeSession = null;
    ctx.save();
    ctx.refresh();
    return false;
  }
  if (act.pendingDoc) openDocumentation(ctx, client, session);
  else openMeeting(ctx, client, session);
  return true;
}

// ---------------------------------------------------------------------------
// Starting a meeting (called by device Home / planet surface)
// ---------------------------------------------------------------------------

ctx.startSessionFromClient = function startSessionFromClient(client) {
  const { state, data } = ctx;
  if (!state || !client || ctx.screen !== 'game') return;
  if (isDeviceOpen()) closeDevice({ refresh: false });
  if (state.activeSession) {
    resumeActiveSession();
    return;
  }
  const booked = client.sessions.filter((s) => {
    const req = getRequest(state, client.id, s.id);
    return req && (req.status === 'booked' || req.status === 'in_session');
  });
  if (!booked.length) {
    sfx('error');
    toast(`No booked appointment with ${client.name} right now. Book a time first on Home.`, { type: 'info' });
    ctx.refresh();
    return;
  }
  const session = booked.find((s) => canStartSession(state, client, s, data.config).ok) || booked[0];
  const res = startMeeting(state, client, session, { clients: data.clients, config: data.config });
  if (!res.ok) {
    sfx('error');
    toast(res.message || 'You cannot start that meeting yet.', { type: 'warn', duration: 4500 });
    ctx.refresh();
    return;
  }
  if (res.doubleBooked && res.doubleBooked.length) {
    sfx('missed');
    const names = res.doubleBooked.map((m) => data.clientById.get(m.clientId)?.name || 'a client');
    toast(`Double-booked! You chose ${client.name}, so ${names.join(' and ')} waited alone. Marked as missed — trust, risk and reputation have shifted.`, { type: 'warn', duration: 6200 });
  } else {
    sfx('start');
  }
  ctx.save();
  renderShell(ctx);
  openMeeting(ctx, client, session);
};

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

function showBootError(err) {
  const root = rootEl();
  const isFile = location.protocol === 'file:';
  root.innerHTML = `
    <div class="boot-error">
      <div class="boot-error-card glass-panel">
        <span class="eyebrow">Social Spacellor</span>
        <h1>${isFile ? 'Please open the game through a tiny local server.' : 'The game data could not be loaded.'}</h1>
        ${isFile ? `<p>Browsers block ES modules and local JSON when a page is opened directly from <code>file://</code>. No build step is needed — just serve this folder:</p>
          <pre>python -m http.server 8080\n# then open http://localhost:8080</pre>
          <pre>node scripts/serve.mjs\n# then open http://localhost:8080</pre>
          <p>On Windows you can also double-click <code>start-game.bat</code>. See <code>README.md</code> for details.</p>` : `<p>${esc(err && err.message ? err.message : 'Unknown error')}</p><p>Check that the <code>data/</code> folder exists and that you are serving the project root over HTTP.</p>`}
      </div>
    </div>`;
}

async function boot() {
  ctx.root = rootEl();
  if (!ctx.root) return;
  installAudioUnlock();
  try {
    ctx.data = await loadGameData();
  } catch (err) {
    console.error('Boot failed', err);
    showBootError(err);
    return;
  }
  ctx.titleSettings = defaultSettings(ctx.data.config);
  ctx.loadedSave = loadFromStorage(ctx.data.config);
  if (ctx.loadedSave) {
    ctx.titleSettings = { ...ctx.titleSettings, ...ctx.loadedSave.settings, roles: [...ctx.loadedSave.settings.roles] };
  }
  applyVolumes(ctx.titleSettings);
  applyMotionClass(ctx.titleSettings.reducedMotion);
  startAmbient();
  renderTitleScreen();

  window.addEventListener('beforeunload', () => {
    if (ctx.state && !ctx.guestMode) saveToStorage(ctx.state, ctx.data.config);
  });
}

boot();

// Expose a small debug handle for console tinkering and automated smoke tests.
window.__SPACELLOR__ = ctx;
