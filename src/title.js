// Title screen: logo, parallax space scene, continue/new/import/options/study.

import { createStarfield, renderPlanet, renderShip, renderCreature, esc } from './art.js';
import { sfx } from './audio.js';
import { t } from './i18n.js';
import { DEFAULT_CREATURE, DEFAULT_SHIP, exportSave } from './state.js';
import { svgIcon, zikiIcon, downloadText, readFileText, toast } from './ui.js';

let titleStarfield = null;
let titlePlanets = [];

export function destroyTitleBackground() {
  if (titleStarfield) {
    titleStarfield.destroy();
    titleStarfield = null;
  }
}

export function setTitleReducedMotion(value) {
  if (titleStarfield) titleStarfield.setReducedMotion(Boolean(value));
}

export function renderTitle(root, ctx) {
  destroyTitleBackground();
  const data = ctx.data;
  const save = ctx.loadedSave;
  const playerCreature = (save && save.player && save.player.creature) || { ...DEFAULT_CREATURE, body: 'pear', eyes: 'lantern', pattern: 'stripes', primary: '#8fd3ff', secondary: '#7c5cff', accent: '#ffd166', clothes: 'scarf' };
  const playerShip = (save && save.player && save.player.ship) || { ...DEFAULT_SHIP, paint: 'aurora' };
  const planetById = data.planetById;
  titlePlanets = ['thalassar', 'vainola', 'prismara'].map((id) => planetById.get(id)).filter(Boolean);

  const saveSummary = save
    ? `<span class="continue-meta">${t('{name} · {species} · Day {day} · {ziki} ziki', {
        name: esc(save.player.name),
        species: esc(save.player.speciesName),
        day: save.clock.day,
        ziki: save.ziki
      })}${save.war && save.war.active ? ` · ${t('⚠ war')}` : ''}</span>`
    : `<span class="continue-meta">${t('No commission on file yet')}</span>`;

  root.innerHTML = `
    <div class="title-screen">
      <canvas id="title-stars" class="starfield-canvas" aria-hidden="true"></canvas>
      <div class="title-nebula nebula-a"></div>
      <div class="title-nebula nebula-b"></div>
      <div class="title-nebula nebula-c"></div>

      <div class="title-orbit title-orbit-a" aria-hidden="true">${titlePlanets[0] ? renderPlanet(titlePlanets[0], { size: 210 }) : ''}</div>
      <div class="title-orbit title-orbit-b" aria-hidden="true">${titlePlanets[1] ? renderPlanet(titlePlanets[1], { size: 130 }) : ''}</div>
      <div class="title-orbit title-orbit-c" aria-hidden="true">${titlePlanets[2] ? renderPlanet(titlePlanets[2], { size: 100 }) : ''}</div>
      <div class="title-ship" aria-hidden="true">${renderShip(playerShip, { size: 260 })}</div>
      <div class="title-creature" aria-hidden="true">${renderCreature(playerCreature, { size: 180 })}</div>

      <main class="title-content">
        <div class="title-brand">
          <span class="title-eyebrow">${t('Concord of Care · Interstellar Social Services')}</span>
          <h1 class="title-logo"><span>Social</span><span class="logo-accent">Spacellor</span></h1>
          <p class="title-tagline">${t('Help aliens with their lives. Write thoughtful records. Try not to start an interplanetary war.')}</p>
        </div>

        <div class="title-menu glass-panel">
          ${save ? `
          <button class="btn btn-primary btn-big title-continue" id="title-continue">
            <span class="btn-two-line"><strong>${t('Continue commission')}</strong>${saveSummary}</span>
            ${svgIcon('arrow')}
          </button>` : `
          <div class="title-nosave"><strong>${t('No commission on file yet.')}</strong><span>${t('Create your spacellor and meet your first clients across six planets.')}</span></div>`}
          <button class="btn btn-secondary btn-big" id="title-new">${save ? t('Start a new commission') : t('New commission')} <span class="btn-sub">${t('creature + ship creator')}</span></button>
          <div class="title-menu-row">
            <button class="btn btn-ghost" id="title-study">${svgIcon('academy')} ${t('Quiz & glossary')}</button>
            <button class="btn btn-ghost" id="title-options">${svgIcon('settings')} ${t('Options')}</button>
          </div>
          <div class="title-menu-row">
            <button class="btn btn-ghost btn-small" id="title-import">⬆ ${t('Import save file')}</button>
            ${save ? `<button class="btn btn-ghost btn-small" id="title-export">⬇ ${t('Export save')}</button>` : ''}
            <input type="file" id="title-file" accept="application/json,.json" hidden />
          </div>
          ${save ? `<div class="title-war-note ${save.war && save.war.active ? '' : 'hidden'}">${svgIcon('warn')} ${t('The galaxy is at war. Your caseload continues — and so does hope.')}</div>` : ''}
        </div>

        <div class="title-feature-strip">
          <div><span class="feature-dot" style="background:#ffd166"></span><strong>${t('{n} clients', { n: data.clients.length })}</strong><span>${t('across {n} worlds', { n: data.planets.length })}</span></div>
          <div><span class="feature-dot" style="background:#6ff2e0"></span><strong>${t('{n} roles', { n: data.roles.length })}</strong><span>${t('mix them your way')}</span></div>
          <div><span class="feature-dot" style="background:#ff9ec4"></span><strong>${t('Biopsychosocial records')}</strong><span>${t('no diagnoses, just good notes')}</span></div>
        </div>
      </main>

      <footer class="title-footer">
        <span>${t('Learning & entertainment only — not professional advice or a substitute for supervised practice. All clients are fictional.')}</span>
      </footer>
    </div>`;

  // Starfield
  const canvas = root.querySelector('#title-stars');
  if (canvas) {
    titleStarfield = createStarfield(canvas, {
      reducedMotion: Boolean((ctx.titleSettings && ctx.titleSettings.reducedMotion) || false),
      density: 1.15
    });
    titleStarfield.start();
  }

  const $ = (sel) => root.querySelector(sel);
  const continueBtn = $('#title-continue');
  if (continueBtn) {
    continueBtn.addEventListener('click', () => {
      sfx('select');
      ctx.continueGame();
    });
  }
  $('#title-new').addEventListener('click', () => {
    sfx('select');
    ctx.startNewGame();
  });
  $('#title-study').addEventListener('click', () => {
    sfx('click');
    ctx.openStudy('quiz');
  });
  $('#title-options').addEventListener('click', () => {
    sfx('click');
    ctx.openSettings(false);
  });
  const fileInput = $('#title-file');
  $('#title-import').addEventListener('click', () => {
    sfx('click');
    fileInput.click();
  });
  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    readFileText(file)
      .then((text) => {
        const ok = ctx.importSaveText(text, { fromSettings: false });
        if (ok === false) {
          /* toast handled by main */
        }
      })
      .catch((err) => {
        toast(err.message || t('Could not read that file.'), { type: 'warn' });
        sfx('error');
      });
  });
  const exportBtn = $('#title-export');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      if (!ctx.loadedSave) return;
      const name = `${(ctx.loadedSave.player && ctx.loadedSave.player.name) || 'spacellor'}-day${ctx.loadedSave.clock.day}.json`.replace(/[^a-z0-9_.-]+/gi, '_');
      downloadText(name, exportSave(ctx.loadedSave));
      sfx('page');
      toast(t('Save exported as a JSON file.'), { type: 'success' });
    });
  }
}
