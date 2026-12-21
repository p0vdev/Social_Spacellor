// Boot, routing between title / creator / game, language toggle, and shared context wiring.

import { loadGameData } from './data.js';
import {
  startMeeting,
  getRequest,
  canStartSession,
  initGameState,
  formatDuration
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
import { openDevice, closeDevice, isDeviceOpen, refreshDeviceLanguage } from './device.js';
import { openSettings, closeSettingsOverlay } from './settings.js';
import { openStudyOverlay, closeStudyOverlay } from './study.js';
import { openMeeting } from './casework.js';
import { openClientFeedback } from './feedback.js';
import { openDocumentation } from './documentation.js';
import { openSummit, runCampaignFlow } from './campaign.js';
import { toast, openModal, clearNode } from './ui.js';
import { esc } from './art.js';
import {
  initI18n,
  getLang,
  setI18nLang,
  normalizeLang,
  storedLang,
  storeLang,
  t
} from './i18n.js';

const ctx = {
  bundle: null,
  data: null,
  loadedSave: null,
  titleSettings: null,
  screen: 'title',
  view: 'planet',
  selectedPlanetId: null,
  guestMode: false,
  root: null,
  creatorDraft: null,
  pendingLang: null,
  _settingsInGame: false,
  _studyTab: 'quiz'
};

const BLOCKING_OVERLAY_SELECTOR = '.borzoi-layer, .meeting-layer, .doc-layer, .feedback-layer, .debrief-layer, .dispatch-layer, .war-layer, .summit-layer, .ending-layer';

function hasBlockingOverlay() {
  return Boolean(document.querySelector(BLOCKING_OVERLAY_SELECTOR));
}

function rootEl() {
  return document.querySelector('#app');
}

function closeAllOverlays() {
  closeSettingsOverlay();
  closeStudyOverlay();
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
// Language toggle (persistent, fixed top-right) & switching
// ---------------------------------------------------------------------------

function setupLanguageToggle() {
  if (document.querySelector('#lang-toggle-root')) return;
  const el = document.createElement('div');
  el.id = 'lang-toggle-root';
  el.className = 'lang-toggle';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Language / Kieli');
  el.innerHTML = `
    <button type="button" data-lang="fi" title="Suomi">FI</button>
    <button type="button" data-lang="en" title="English">EN</button>`;
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-lang]');
    if (!btn) return;
    ctx.setLanguage(btn.dataset.lang);
  });
  document.body.appendChild(el);
}

function updateLanguageToggle(selectedLang = ctx.pendingLang || getLang()) {
  const root = document.querySelector('#lang-toggle-root');
  if (!root) return;
  root.querySelectorAll('button[data-lang]').forEach((b) => {
    const on = b.dataset.lang === selectedLang;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

/** Apply a language immediately: swap localised data, translate i18n, and re-render the current screen. */
function applyLanguageNow(lang) {
  const target = normalizeLang(lang);
  setI18nLang(target);
  if (ctx.bundle) Object.assign(ctx.data, ctx.bundle[target]);
  ctx.pendingLang = null;
  updateLanguageToggle(target);
  if (ctx.screen === 'title') {
    const settingsOpen = Boolean(document.querySelector('.settings-layer'));
    const studyOpen = Boolean(document.querySelector('.study-layer'));
    if (settingsOpen) closeSettingsOverlay();
    if (studyOpen) closeStudyOverlay();
    renderTitleScreen();
    if (settingsOpen) openSettings(ctx, { inGame: false, onClose: () => {} });
    if (studyOpen) openStudyOverlay(ctx, { tab: ctx._studyTab || 'quiz', onClose: () => {} });
    return;
  }
  if (ctx.screen === 'creator') {
    openCreatorScreen({ keepDraft: true });
    return;
  }
  if (ctx.screen === 'game') {
    if (hasBlockingOverlay()) return;
    const settingsOpen = Boolean(document.querySelector('.settings-layer'));
    const studyOpen = Boolean(document.querySelector('.study-layer'));
    if (settingsOpen) closeSettingsOverlay();
    if (studyOpen) closeStudyOverlay();
    ctx.refresh();
    if (isDeviceOpen()) refreshDeviceLanguage();
    if (settingsOpen) openSettings(ctx, { inGame: Boolean(ctx._settingsInGame), onClose: () => {} });
    if (studyOpen) openStudyOverlay(ctx, { tab: ctx._studyTab || 'quiz', onClose: () => {} });
  }
}

/** If the player picked a language while a blocking task screen was open, apply it as soon as we are back in free play. */
function flushPendingLanguage() {
  if (!ctx.pendingLang || hasBlockingOverlay()) return false;
  const lang = ctx.pendingLang;
  applyLanguageNow(lang);
  return true;
}

ctx.setLanguage = function setLanguage(lang) {
  const target = normalizeLang(lang);
  storeLang(target);
  updateLanguageToggle(target);
  if (hasBlockingOverlay()) {
    ctx.pendingLang = target;
    sfx('click');
    toast(t('Language will switch after this screen.'), { type: 'info', duration: 3200 });
    return;
  }
  ctx.pendingLang = null;
  applyLanguageNow(target);
  sfx('click');
};

// ---------------------------------------------------------------------------
// Persistence / context methods
// ---------------------------------------------------------------------------

ctx.save = function save() {
  if (ctx.guestMode || !ctx.state || !ctx.data) return;
  saveToStorage(ctx.state, ctx.data.config);
};

ctx.refresh = function refresh() {
  if (ctx.screen === 'game') {
    if (flushPendingLanguage()) return;
    if (ctx.state && ctx.data) renderShell(ctx);
  }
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
  ctx._settingsInGame = Boolean(inGame);
  openSettings(ctx, { inGame, onClose: () => {} });
};

ctx.openStudy = function openStudy(tab = 'quiz') {
  ctx._studyTab = tab === 'glossary' ? 'glossary' : 'quiz';
  openStudyOverlay(ctx, { tab: ctx._studyTab, onClose: () => {} });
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
  ctx.creatorDraft = null;
  ctx.screen = 'title';
  ctx.view = 'planet';
  if (ctx.data) {
    ctx.loadedSave = loadFromStorage(ctx.data.config);
    if (ctx.loadedSave) {
      ctx.titleSettings = { ...ctx.titleSettings, ...ctx.loadedSave.settings, roles: [...ctx.loadedSave.settings.roles] };
      applyVolumes(ctx.titleSettings);
      applyMotionClass(ctx.titleSettings.reducedMotion);
    }
    if (ctx.pendingLang) {
      const lang = ctx.pendingLang;
      ctx.pendingLang = null;
      applyLanguageNow(lang);
      return;
    }
    renderTitleScreen();
  }
};

ctx.afterDebrief = function afterDebrief() {
  ctx.save();
  if (flushPendingLanguage()) {
    runCampaignFlow(ctx);
    return;
  }
  if (ctx.screen === 'game') renderShell(ctx);
  runCampaignFlow(ctx);
};

ctx.afterLanguageRefresh = function afterLanguageRefresh() {
  // called by overlays after they re-render their own content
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
    toast(t('Save imported. Welcome back, {name}.', { name: esc(imported.player.name) }), { type: 'success' });
    enterGame(imported);
    return true;
  } catch (err) {
    sfx('error');
    toast(err.message ? t(err.message) : t('Could not import that save.'), { type: 'warn', duration: 5200 });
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
    toast(t('No saved commission was found in this browser.'), { type: 'info' });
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
      title: t('Start a new commission?'),
      icon: 'star',
      html: `<p>${t('You already have a saved commission for {name} (Day {day}). Starting a new one will replace it in this browser when you finish the creator.', { name: `<strong>${esc(ctx.loadedSave.player.name)}</strong>`, day: ctx.loadedSave.clock.day })}</p><p class="muted">${t('Want to keep the old one? Cancel and export it from Options first — or from the title screen.')}</p>`,
      buttons: [
        { text: t('Cancel'), kind: 'btn-ghost' },
        { text: t('Create a new spacellor'), kind: 'btn-primary', onClick: begin }
      ]
    });
  } else {
    begin();
  }
};

function openCreatorScreen({ keepDraft = false } = {}) {
  ctx.screen = 'creator';
  destroyTitleBackground();
  cleanupShell();
  closeAllOverlays();
  const draft = keepDraft && ctx.creatorDraft ? ctx.creatorDraft : null;
  const initial = draft || {
    name: '',
    speciesName: '',
    creature: { ...DEFAULT_CREATURE, body: 'pear', eyes: 'lantern', pattern: 'stripes', clothes: 'scarf', primary: '#8fd3ff', secondary: '#7c5cff', accent: '#ffd166' },
    ship: { ...DEFAULT_SHIP, paint: 'aurora', part: 'dish' },
    settings: { roles: ctx.titleSettings ? ctx.titleSettings.roles : [] }
  };
  ctx.creatorDraft = initial;
  ctx.root.innerHTML = '';
  renderCreator(ctx.root, ctx, {
    initial,
    owned: [],
    mode: 'new',
    onDraftChange: (d) => { ctx.creatorDraft = d; },
    onDone: handleCreatorDone,
    onCancel: () => {
      ctx.creatorDraft = null;
      ctx.screen = 'title';
      renderTitleScreen();
    }
  });
}

function handleCreatorDone({ player, settings }) {
  if (!ctx.data) return;
  ctx.creatorDraft = null;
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
  toast(t('Welcome aboard, {name}. Your first clients have sent appointment requests to your smart device.', { name: state.player.name }), { type: 'success', duration: 5200 });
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
  if (act.feedbackPending) openClientFeedback(ctx, client, session, { borzoiMode: Boolean(act.skipped) });
  else if (act.pendingDoc) openDocumentation(ctx, client, session);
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
    toast(t('No booked appointment with {name} right now. Book a time first on Home.', { name: client.name }), { type: 'info' });
    ctx.refresh();
    return;
  }
  const session = booked.find((s) => canStartSession(state, client, s, data.config).ok) || booked[0];
  const res = startMeeting(state, client, session, { clients: data.clients, config: data.config, extensions: data.extensions });
  if (!res.ok) {
    sfx('error');
    toast(res.message ? t(res.message) : t('You cannot start that meeting yet.'), { type: 'warn', duration: 4500 });
    ctx.refresh();
    return;
  }
  if (res.doubleBooked && res.doubleBooked.length) {
    sfx('missed');
    const names = res.doubleBooked.map((m) => data.clientById.get(m.clientId)?.name || t('a client'));
    toast(t('Double-booked! You chose {client}, so {names} waited alone. Marked as missed — trust, risk and reputation have shifted.', { client: client.name, names: names.join(t(' and ')) }), { type: 'warn', duration: 6200 });
  } else {
    sfx('start');
  }
  ctx.save();
  ctx.refresh();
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
        <h1>${isFile ? t('Please open the game through a tiny local server.') : t('The game data could not be loaded.')}</h1>
        ${isFile ? `<p>${t('Browsers block ES modules and local JSON when a page is opened directly from {scheme}. No build step is needed — just serve this folder:', { scheme: '<code>file://</code>' })}</p>
          <pre>python -m http.server 8080\n# then open http://localhost:8080</pre>
          <pre>node scripts/serve.mjs\n# then open http://localhost:8080</pre>
          <p>${t('On Windows you can also double-click {file}. See {readme} for details.', { file: '<code>start-game.bat</code>', readme: '<code>README.md</code>' })}</p>` : `<p>${esc(err && err.message ? err.message : t('Unknown error'))}</p><p>${t('Check that the {folder} folder exists and that you are serving the project root over HTTP.', { folder: '<code>data/</code>' })}</p>`}
      </div>
    </div>`;
}

async function boot() {
  ctx.root = rootEl();
  if (!ctx.root) return;
  installAudioUnlock();
  try {
    ctx.bundle = await loadGameData();
  } catch (err) {
    console.error('Boot failed', err);
    showBootError(err);
    return;
  }
  const lang = storedLang();
  initI18n(ctx.bundle.uiFi, lang);
  ctx.data = {};
  Object.assign(ctx.data, ctx.bundle[lang]);
  setupLanguageToggle();
  updateLanguageToggle(lang);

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
