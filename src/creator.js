// Spore-style 2D creature + ship creator with identity and role selection.

import { renderCreature, renderShip, creatorOptions, cosmeticValueLabel, BASE_CREATURE_OPTIONS, BASE_SHIP_OPTIONS, PAINTS, esc } from './art.js';
import { DEFAULT_CREATURE, DEFAULT_SHIP } from './state.js';
import { sfx } from './audio.js';
import { t } from './i18n.js';
import { runBorzoi } from './borzoi.js';
import { toast } from './ui.js';

const COLOR_PRESETS = [
  { name: 'Lagoon', primary: '#8fd3ff', secondary: '#7c5cff', accent: '#ffd166' },
  { name: 'Ember', primary: '#ffb347', secondary: '#7a2e1f', accent: '#ffe08a' },
  { name: 'Meadow', primary: '#b6e388', secondary: '#2f6f56', accent: '#ffe066' },
  { name: 'Rose', primary: '#ffb3d1', secondary: '#8a3f79', accent: '#7af0ff' },
  { name: 'Tide', primary: '#7ce8dd', secondary: '#1f5f8b', accent: '#ff9ec4' },
  { name: 'Dusk', primary: '#b9a2ff', secondary: '#3a2a78', accent: '#ffcf7a' },
  { name: 'Snow', primary: '#f4f1ff', secondary: '#8994d6', accent: '#ff8fa3' },
  { name: 'Foundry', primary: '#d99066', secondary: '#402a22', accent: '#ffcf5c' }
];

const FIRST_NAMES = ['Nova', 'Kai', 'Sulo', 'Lumi', 'Vega', 'Ari', 'Pip', 'Oona', 'Remy', 'Tavi', 'Juno', 'Eli', 'Sora', 'Mika', 'Aino', 'Onni'];
const SPECIES_NAMES = ['Starling', 'Lumen', 'Comet', 'Mossling', 'Tidekin', 'Emberling', 'Quietling', 'Cloudling', 'Moonmoth', 'Dawnling'];

const GROUPS_CREATURE = [
  { key: 'body', label: 'Body shape' },
  { key: 'limbs', label: 'Limbs' },
  { key: 'eyes', label: 'Eyes' },
  { key: 'mouth', label: 'Mouth' },
  { key: 'pattern', label: 'Pattern' }
];
const GROUPS_EXTRA = [
  { key: 'clothes', label: 'Clothes' },
  { key: 'accessory', label: 'Accessory' }
];
const GROUPS_SHIP = [
  { key: 'hull', label: 'Hull' },
  { key: 'part', label: 'Part' },
  { key: 'paint', label: 'Paint' }
];

function rand(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickValue(list, fallbackIndex = 0) {
  return list && list.length ? list[fallbackIndex % list.length].value : null;
}

export function renderCreator(root, ctx, { onDone, onCancel, initial = null, owned = [], mode = 'new', onDraftChange = null } = {}) {
  const data = ctx.data;
  const options = creatorOptions(data, owned || []);
  const config = data.config || {};
  const allRoleIds = data.roles.map((r) => r.id);

  // Translated labels for the fixed picker groups and colour presets (looked up at render time).
  const groupLabels = {
    body: t('Body shape'),
    limbs: t('Limbs'),
    eyes: t('Eyes'),
    mouth: t('Mouth'),
    pattern: t('Pattern'),
    clothes: t('Clothes'),
    accessory: t('Accessory')
  };
  const presetLabels = {
    Lagoon: t('Lagoon'),
    Ember: t('Ember'),
    Meadow: t('Meadow'),
    Rose: t('Rose'),
    Tide: t('Tide'),
    Dusk: t('Dusk'),
    Snow: t('Snow'),
    Foundry: t('Foundry')
  };

  const creature = { ...DEFAULT_CREATURE, ...((initial && initial.creature) || {}) };
  const ship = { ...DEFAULT_SHIP, ...((initial && initial.ship) || {}) };
  for (const [key, fallback] of [['eyeSpacing', 27], ['eyeHeight', -16], ['clothesOffsetX', 0], ['clothesOffsetY', 0], ['clothesScale', 1]]) {
    if (!Number.isFinite(Number(creature[key]))) creature[key] = fallback;
  }
  let playerName = (initial && initial.name) || '';
  let speciesName = (initial && initial.speciesName) || '';
  let roles = new Set((initial && initial.settings && initial.settings.roles && initial.settings.roles.length ? initial.settings.roles : (config.creator && config.creator.defaultRoles) || allRoleIds).filter((r) => allRoleIds.includes(r)));
  if (!roles.size) roles = new Set(allRoleIds);

  // Ensure all chosen values exist in the allowed options for this mode.
  for (const group of [...GROUPS_CREATURE, ...GROUPS_EXTRA]) {
    if (!options.creature[group.key].some((o) => o.value === creature[group.key])) creature[group.key] = options.creature[group.key][0].value;
  }
  for (const group of GROUPS_SHIP) {
    if (!options.ship[group.key].some((o) => o.value === ship[group.key])) ship[group.key] = options.ship[group.key][0].value;
  }

  root.innerHTML = `
    <div class="creator-screen">
      <div class="creator-top">
        <button class="btn btn-ghost btn-small" id="creator-back">${'←'} ${t('Back')}</button>
        <div class="creator-heading">
          <span class="eyebrow">${mode === 'new' ? t('Concord of Care · Commission intake') : t('Wardrobe')}</span>
          <h1>${mode === 'new' ? t('Create your spacellor') : t('Customise your spacellor')}</h1>
        </div>
        <div class="creator-top-right"><span class="pill pill-soft">${t('2.5D SVG parts')}</span></div>
      </div>

      <div class="creator-layout">
        <aside class="creator-preview glass-panel">
          <div class="preview-stage">
            <div class="preview-stars"></div>
            <div class="preview-label">${t('Your creature')}</div>
            <div id="preview-creature" class="preview-creature"></div>
            <div class="preview-name"><strong id="preview-player-name">${t('Nova')}</strong><span id="preview-species-name">${t('Starling')}</span></div>
          </div>
          <div class="preview-ship-card">
            <div class="preview-label">${t('Your ship · the <em>Good Listener</em>')}</div>
            <div id="preview-ship" class="preview-ship"></div>
            <div class="preview-ship-meta" id="preview-ship-meta"></div>
          </div>
          <div class="creator-actions">
            <button class="btn btn-ghost" id="creator-surprise">🎲 ${t('Surprise me')}</button>
            <button class="btn btn-borzoi" id="creator-borzoi"><span class="borzoi-mini">🐕</span> ${t('Let me do this for you')}</button>
          </div>
        </aside>

        <main class="creator-controls">
          <section class="creator-section glass-panel">
            <h2><span class="step-num">1</span> ${t('Who is behind the badge?')}</h2>
            <div class="field-grid two">
              <label class="field"><span>${t('Spacellor name')}</span><input id="input-name" type="text" maxlength="24" placeholder="${t('Nova')}" value="${esc(playerName)}" autocomplete="off" /></label>
              <label class="field"><span>${t('Species name')}</span><input id="input-species" type="text" maxlength="24" placeholder="${t('Starling')}" value="${esc(speciesName)}" autocomplete="off" /></label>
            </div>
          </section>

          <section class="creator-section glass-panel">
            <h2><span class="step-num">2</span> ${t('Build your creature')}</h2>
            <div class="picker-grid">
              ${GROUPS_CREATURE.map((g) => `<div class="picker-group"><div class="picker-label">${groupLabels[g.key] || esc(g.label)}</div><div class="part-options" data-picker="${g.key}" data-target="creature"></div></div>`).join('')}
            </div>
            <div class="picker-extra-grid">
              ${GROUPS_EXTRA.map((g) => `<div class="picker-group"><div class="picker-label">${groupLabels[g.key] || esc(g.label)}</div><div class="part-options" data-picker="${g.key}" data-target="creature"></div></div>`).join('')}
            </div>
            <div class="color-row-wrap">
              <div class="picker-label">${t('Skin, secondary and accent colours')}</div>
              <div class="color-inputs">
                <label class="color-field"><input type="color" id="color-primary" value="${esc(creature.primary)}" /><span>${t('Primary')}</span></label>
                <label class="color-field"><input type="color" id="color-secondary" value="${esc(creature.secondary)}" /><span>${t('Secondary')}</span></label>
                <label class="color-field"><input type="color" id="color-accent" value="${esc(creature.accent)}" /><span>${t('Accent')}</span></label>
              </div>
              <div class="color-presets" id="color-presets">
                ${COLOR_PRESETS.map((p, i) => `<button class="preset-swatch" data-preset="${i}" title="${esc(presetLabels[p.name] || p.name)}" aria-label="${esc(t('{name} palette', { name: presetLabels[p.name] || p.name }))}"><span style="background:${p.primary}"></span><span style="background:${p.secondary}"></span><span style="background:${p.accent}"></span></button>`).join('')}
              </div>
            </div>
            <div class="slider-grid">
              <label class="slider-field"><span>${t('Size')} <output id="out-size"></output></span><input type="range" id="slider-size" min="0.8" max="1.25" step="0.01" value="${Number(creature.size) || 1}" /></label>
              <label class="slider-field"><span>${t('Stretch')} <output id="out-stretch"></output></span><input type="range" id="slider-stretch" min="0.85" max="1.25" step="0.01" value="${Number(creature.stretch) || 1}" /></label>
            </div>
            <div class="placement-panel">
              <div class="picker-label">${t('Move eyes & clothes')}</div>
              <div class="slider-grid three">
                <label class="slider-field"><span>${t('Eye spacing')} <output id="out-eye-spacing"></output></span><input type="range" id="slider-eye-spacing" min="18" max="38" step="1" value="${creature.eyeSpacing}" /></label>
                <label class="slider-field"><span>${t('Eye height')} <output id="out-eye-height"></output></span><input type="range" id="slider-eye-height" min="-30" max="-2" step="1" value="${creature.eyeHeight}" /></label>
                <label class="slider-field"><span>${t('Clothes sideways')} <output id="out-clothes-x"></output></span><input type="range" id="slider-clothes-x" min="-20" max="20" step="1" value="${creature.clothesOffsetX}" /></label>
                <label class="slider-field"><span>${t('Clothes up / down')} <output id="out-clothes-y"></output></span><input type="range" id="slider-clothes-y" min="-20" max="20" step="1" value="${creature.clothesOffsetY}" /></label>
                <label class="slider-field"><span>${t('Clothes size')} <output id="out-clothes-scale"></output></span><input type="range" id="slider-clothes-scale" min="0.85" max="1.15" step="0.01" value="${creature.clothesScale}" /></label>
              </div>
            </div>
          </section>

          <section class="creator-section glass-panel">
            <h2><span class="step-num">3</span> ${t('Choose your ship')}</h2>
            <div class="picker-grid ship-pickers">
              ${['hull', 'part'].map((key) => `<div class="picker-group"><div class="picker-label">${key === 'hull' ? t('Hull shape') : t('Hull part')}</div><div class="part-options" data-picker="${key}" data-target="ship"></div></div>`).join('')}
            </div>
            <div class="picker-group"><div class="picker-label">${t('Paint job')}</div><div class="part-options paint-options" data-picker="paint" data-target="ship"></div></div>
          </section>

          <section class="creator-section glass-panel">
            <h2><span class="step-num">4</span> ${t('Which roles will you take?')}</h2>
            <p class="section-note">${t('Enable the roles you want in this commission. You can mix as many as you like, and change them later in Options. Clients from enabled roles will appear across the six planets.')}</p>
            <div class="role-cards" id="role-cards">
              ${data.roles.map((r) => `
                <label class="role-card" data-role="${r.id}">
                  <input type="checkbox" value="${r.id}" ${roles.has(r.id) ? 'checked' : ''} />
                  <span class="role-check"></span>
                  <span class="role-copy"><strong>${esc(r.label)}</strong><em>${esc(r.description)}</em><small>${esc((r.typicalMethods || []).slice(0, 3).join(' · '))}</small></span>
                </label>`).join('')}
            </div>
            <div class="role-error" id="role-error" hidden>${t('Choose at least one role to begin.')}</div>
          </section>

          <section class="creator-section creator-final glass-panel">
            <div class="creator-disclaimer">${t('This is a game for learning and entertainment, not professional advice. Your creature, ship and choices stay in this browser save.')}</div>
            <div class="creator-finish-row">
              <button class="btn btn-primary btn-big" id="creator-start">${mode === 'new' ? t('Start my commission →') : t('Save changes')}</button>
            </div>
          </section>
        </main>
      </div>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const previewCreature = $('#preview-creature');
  const previewShip = $('#preview-ship');

  function renderPickers() {
    root.querySelectorAll('.part-options').forEach((container) => {
      const key = container.dataset.picker;
      const target = container.dataset.target;
      const list = options[target][key] || [];
      const selected = target === 'creature' ? creature[key] : ship[key];
      container.innerHTML = list
        .map((opt, idx) => {
          const active = opt.value === selected;
          const paint = target === 'ship' && key === 'paint' ? PAINTS[opt.value] : null;
          const swatch = paint ? `<span class="paint-dot" style="background:linear-gradient(135deg, ${paint.hull1}, ${paint.hull2})"></span>` : '';
          return `<button type="button" class="option-chip ${active ? 'active' : ''}" data-target="${target}" data-key="${key}" data-idx="${idx}" aria-pressed="${active}">${swatch}${esc(t(opt.label))}${opt.cosmeticId ? ' <span class="chip-star">★</span>' : ''}</button>`;
        })
        .join('');
    });
  }

  function draft() {
    return {
      player: { name: playerName.trim() || 'Nova', speciesName: speciesName.trim() || 'Starling', creature: { ...creature }, ship: { ...ship } },
      settings: { roles: [...roles] }
    };
  }
  function notifyDraft() {
    if (typeof onDraftChange === 'function') onDraftChange(draft());
  }

  function updatePreview() {
    previewCreature.innerHTML = renderCreature(creature, { size: 250 });
    previewShip.innerHTML = renderShip(ship, { size: 250 });
    const nm = playerName.trim() || t('Nova');
    const sp = speciesName.trim() || t('Starling');
    $('#preview-player-name').textContent = nm;
    $('#preview-species-name').textContent = sp;
    const paint = PAINTS[ship.paint] || PAINTS.aurora;
    $('#preview-ship-meta').innerHTML = `<span class="dot" style="background:${paint.hull1}"></span><span class="dot" style="background:${paint.hull2}"></span><span>${esc(t(cosmeticValueLabel(data, 'ship', 'hull', ship.hull)))} · ${esc(t(cosmeticValueLabel(data, 'ship', 'paint', ship.paint)))}</span>`;
    $('#out-size').textContent = `${Math.round((Number(creature.size) || 1) * 100)}%`;
    $('#out-stretch').textContent = `${Math.round((Number(creature.stretch) || 1) * 100)}%`;
    $('#out-eye-spacing').textContent = `${Math.round(Number(creature.eyeSpacing))}`;
    $('#out-eye-height').textContent = `${Math.round(Number(creature.eyeHeight))}`;
    $('#out-clothes-x').textContent = `${Math.round(Number(creature.clothesOffsetX))}`;
    $('#out-clothes-y').textContent = `${Math.round(Number(creature.clothesOffsetY))}`;
    $('#out-clothes-scale').textContent = `${Math.round(Number(creature.clothesScale) * 100)}%`;
    notifyDraft();
  }

  function syncColors() {
    $('#color-primary').value = creature.primary;
    $('#color-secondary').value = creature.secondary;
    $('#color-accent').value = creature.accent;
  }

  function syncRoles() {
    roles = new Set(Array.from(root.querySelectorAll('#role-cards input:checked')).map((i) => i.value));
    root.querySelectorAll('#role-cards input[type="checkbox"]').forEach((cb) => {
      cb.closest('.role-card').classList.toggle('checked', cb.checked);
    });
    $('#role-error').hidden = roles.size > 0;
    notifyDraft();
  }

  function readIdentity() {
    playerName = $('#input-name').value;
    speciesName = $('#input-species').value;
  }

  renderPickers();
  updatePreview();
  syncRoles();
  notifyDraft();

  root.querySelector('.creator-controls').addEventListener('click', (e) => {
    const chip = e.target.closest('.option-chip');
    if (chip) {
      readIdentity();
      const { target, key } = chip.dataset;
      const idx = Number(chip.dataset.idx);
      const opt = options[target][key][idx];
      if (!opt) return;
      if (target === 'creature') creature[key] = opt.value;
      else ship[key] = opt.value;
      sfx('click');
      renderPickers();
      updatePreview();
      return;
    }
    const preset = e.target.closest('.preset-swatch');
    if (preset) {
      const p = COLOR_PRESETS[Number(preset.dataset.preset)];
      if (p) {
        creature.primary = p.primary;
        creature.secondary = p.secondary;
        creature.accent = p.accent;
        syncColors();
        sfx('click');
        updatePreview();
      }
    }
  });

  root.querySelector('#role-cards').addEventListener('change', () => {
    readIdentity();
    syncRoles();
    sfx('click');
  });

  $('#color-primary').addEventListener('input', (e) => { creature.primary = e.target.value; updatePreview(); });
  $('#color-secondary').addEventListener('input', (e) => { creature.secondary = e.target.value; updatePreview(); });
  $('#color-accent').addEventListener('input', (e) => { creature.accent = e.target.value; updatePreview(); });

  $('#slider-size').addEventListener('input', (e) => { creature.size = Number(e.target.value); updatePreview(); });
  $('#slider-stretch').addEventListener('input', (e) => { creature.stretch = Number(e.target.value); updatePreview(); });
  $('#slider-eye-spacing').addEventListener('input', (e) => { creature.eyeSpacing = Number(e.target.value); updatePreview(); });
  $('#slider-eye-height').addEventListener('input', (e) => { creature.eyeHeight = Number(e.target.value); updatePreview(); });
  $('#slider-clothes-x').addEventListener('input', (e) => { creature.clothesOffsetX = Number(e.target.value); updatePreview(); });
  $('#slider-clothes-y').addEventListener('input', (e) => { creature.clothesOffsetY = Number(e.target.value); updatePreview(); });
  $('#slider-clothes-scale').addEventListener('input', (e) => { creature.clothesScale = Number(e.target.value); updatePreview(); });

  $('#input-name').addEventListener('input', () => { readIdentity(); updatePreview(); });
  $('#input-species').addEventListener('input', () => { readIdentity(); updatePreview(); });

  function randomize({ names = true, rolesToo = false } = {}) {
    readIdentity();
    const p = rand(COLOR_PRESETS);
    creature.body = rand(BASE_CREATURE_OPTIONS.body).value;
    creature.limbs = rand(BASE_CREATURE_OPTIONS.limbs).value;
    creature.eyes = rand(BASE_CREATURE_OPTIONS.eyes).value;
    creature.mouth = rand(BASE_CREATURE_OPTIONS.mouth).value;
    creature.pattern = rand(BASE_CREATURE_OPTIONS.pattern).value;
    creature.primary = p.primary;
    creature.secondary = p.secondary;
    creature.accent = p.accent;
    creature.size = Math.round((0.92 + Math.random() * 0.2) * 100) / 100;
    creature.stretch = Math.round((0.92 + Math.random() * 0.18) * 100) / 100;
    creature.eyeSpacing = Math.round(22 + Math.random() * 10);
    creature.eyeHeight = Math.round(-22 + Math.random() * 9);
    creature.clothesOffsetX = Math.round(-5 + Math.random() * 10);
    creature.clothesOffsetY = Math.round(-6 + Math.random() * 10);
    creature.clothesScale = Math.round((0.94 + Math.random() * 0.12) * 100) / 100;
    creature.clothes = Math.random() < 0.72 ? rand(BASE_CREATURE_OPTIONS.clothes.filter((o) => o.value)).value : null;
    creature.accessory = Math.random() < 0.62 ? rand(BASE_CREATURE_OPTIONS.accessory.filter((o) => o.value)).value : null;
    ship.hull = rand(BASE_SHIP_OPTIONS.hull).value;
    ship.paint = rand(BASE_SHIP_OPTIONS.paint).value;
    ship.part = Math.random() < 0.65 ? rand(BASE_SHIP_OPTIONS.part.filter((o) => o.value)).value : null;
    // Ensure any random base values are still allowed in this mode (base always allowed).
    if (names) {
      if (!playerName.trim()) playerName = rand(FIRST_NAMES);
      if (!speciesName.trim()) speciesName = rand(SPECIES_NAMES);
      $('#input-name').value = playerName;
      $('#input-species').value = speciesName;
    }
    if (rolesToo && !roles.size) {
      roles = new Set(allRoleIds);
      root.querySelectorAll('#role-cards input[type="checkbox"]').forEach((cb) => { cb.checked = true; });
    }
    $('#slider-size').value = creature.size;
    $('#slider-stretch').value = creature.stretch;
    $('#slider-eye-spacing').value = creature.eyeSpacing;
    $('#slider-eye-height').value = creature.eyeHeight;
    $('#slider-clothes-x').value = creature.clothesOffsetX;
    $('#slider-clothes-y').value = creature.clothesOffsetY;
    $('#slider-clothes-scale').value = creature.clothesScale;
    syncColors();
    renderPickers();
    syncRoles();
    updatePreview();
  }

  $('#creator-surprise').addEventListener('click', () => { sfx('select'); randomize({ names: true }); });

  $('#creator-borzoi').addEventListener('click', () => {
    sfx('click');
    runBorzoi(() => {
      randomize({ names: true, rolesToo: !roles.size });
      readIdentity();
      const finalRoles = roles.size ? [...roles] : [...allRoleIds];
      sfx('success');
      onDone({
        player: { name: playerName.trim() || 'Nova', speciesName: speciesName.trim() || 'Starling', creature: { ...creature }, ship: { ...ship } },
        settings: { roles: finalRoles }
      });
    });
  });

  $('#creator-start').addEventListener('click', () => {
    readIdentity();
    syncRoles();
    if (!roles.size) {
      $('#role-error').hidden = false;
      $('#role-cards').scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(t('Choose at least one role first.'), { type: 'warn' });
      sfx('error');
      return;
    }
    sfx('success');
    onDone({
      player: { name: playerName.trim() || 'Nova', speciesName: speciesName.trim() || 'Starling', creature: { ...creature }, ship: { ...ship } },
      settings: { roles: [...roles] }
    });
  });

  $('#creator-back').addEventListener('click', () => { sfx('back'); if (onCancel) onCancel(); });
}
