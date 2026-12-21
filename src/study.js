// Standalone practice quiz + glossary overlay (title screen). Uses an in-memory guest state only.

import { defaultState } from './state.js';
import { sfx } from './audio.js';
import { renderQuizApp } from './quiz.js';
import { renderGlossaryApp } from './glossary.js';
import { svgIcon } from './ui.js';
import { t } from './i18n.js';

let activeStudyClose = null;

export function closeStudyOverlay() {
  if (activeStudyClose) {
    const fn = activeStudyClose;
    activeStudyClose = null;
    fn();
  }
}

export function openStudyOverlay(ctx, { tab = 'quiz', onClose = null } = {}) {
  const guestState = defaultState(ctx.data.config);
  guestState.player = {
    name: 'Guest Spacellor',
    speciesName: 'Starling',
    creature: { body: 'orb', limbs: 'stubby', eyes: 'button', mouth: 'soft', pattern: 'spots', primary: '#8fd3ff', secondary: '#7c5cff', accent: '#ffd166', size: 1, stretch: 1, clothes: null, accessory: null },
    ship: { hull: 'saucer', paint: 'aurora', part: null }
  };
  guestState.settings = { ...guestState.settings, ...(ctx.titleSettings || {}) };
  guestState.ziki = 0;
  const guestCtx = {
    ...ctx,
    state: guestState,
    guestMode: true,
    save: () => {},
    refresh: () => {}
  };
  const overlay = document.createElement('div');
  overlay.className = 'study-layer';
  overlay.innerHTML = `
    <div class="study-shell">
      <header class="study-head">
        <div class="study-brand"><span class="brand-mark">✶</span><div><span class="eyebrow">${t('Practice mode · not saved')}</span><h2>${t('Spacellor Academy')}</h2></div></div>
        <div class="study-tabs" role="tablist">
          <button class="device-tab ${tab === 'quiz' ? 'active' : ''}" data-study-tab="quiz">${svgIcon('quiz')}<span>${t('Quiz')}</span></button>
          <button class="device-tab ${tab === 'glossary' ? 'active' : ''}" data-study-tab="glossary">${svgIcon('book')}<span>${t('Glossary')}</span></button>
        </div>
        <button class="icon-btn study-close" id="study-close" aria-label="${t('Close academy')}">${svgIcon('close')}</button>
      </header>
      <div class="study-body" id="study-body"></div>
    </div>`;
  const root = document.querySelector('#overlay-root');
  root.appendChild(overlay);
  let activeTab = tab;
  const body = overlay.querySelector('#study-body');

  function renderTab() {
    overlay.querySelectorAll('[data-study-tab]').forEach((b) => b.classList.toggle('active', b.dataset.studyTab === activeTab));
    body.innerHTML = '';
    body.scrollTop = 0;
    if (activeTab === 'quiz') renderQuizApp(body, guestCtx, { guest: true });
    else renderGlossaryApp(body, guestCtx);
  }

  function close() {
    if (activeStudyClose === close) activeStudyClose = null;
    document.removeEventListener('keydown', onKey);
    sfx('back');
    overlay.remove();
    if (onClose) onClose();
  }
  activeStudyClose = close;
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.querySelector('#study-close').addEventListener('click', close);
  overlay.querySelectorAll('[data-study-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (activeTab === btn.dataset.studyTab) return;
      sfx('click');
      activeTab = btn.dataset.studyTab;
      renderTab();
    });
  });
  renderTab();
  return { close };
}
