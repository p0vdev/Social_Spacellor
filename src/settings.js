// Settings / options overlay: roles, volumes, text speed, reduced motion, save data, title.

import { applyVolumes, sfx, setMusicVolume, setSfxVolume } from './audio.js';
import { applyUnlockWave, ensureRequests } from './core.js';
import { t } from './i18n.js';
import { exportSave } from './state.js';
import { downloadText, svgIcon, toast, readFileText } from './ui.js';

let activeSettingsClose = null;

export function closeSettingsOverlay() {
  if (activeSettingsClose) {
    const fn = activeSettingsClose;
    activeSettingsClose = null;
    fn({ saved: false });
  }
}

export function openSettings(ctx, { inGame = false, onClose = null } = {}) {
  const data = ctx.data;
  const config = data.config;
  const target = inGame && ctx.state ? ctx.state.settings : ctx.titleSettings;
  const initial = JSON.parse(JSON.stringify(target || {}));
  const allRoleIds = data.roles.map((r) => r.id);
  let selectedRoles = new Set((initial.roles && initial.roles.length ? initial.roles : allRoleIds).filter((r) => allRoleIds.includes(r)));
  if (!selectedRoles.size) selectedRoles = new Set(allRoleIds);

  const layer = document.createElement('div');
  layer.className = 'settings-layer';
  layer.innerHTML = `
    <div class="settings-shell glass-panel" role="dialog" aria-modal="true" aria-label="${t('Options')}">
      <header class="settings-head">
        <div><span class="eyebrow">${t('Spacellor Device · Options')}</span><h2>${t('Options')}</h2></div>
        <button class="icon-btn" id="settings-x" aria-label="${t('Close options')}">${svgIcon('close')}</button>
      </header>
      <div class="settings-body">
        <section class="settings-section">
          <h3>${t('Roles you take')}</h3>
          <p class="settings-note">${t('Enable the roles you want. Mix as many as you like. Changes take effect for new clients across the planets; clients already in your caseload stay with you.')}</p>
          <div class="settings-roles" id="settings-roles">
            ${data.roles.map((r) => `<label class="settings-role ${selectedRoles.has(r.id) ? 'checked' : ''}"><input type="checkbox" value="${r.id}" ${selectedRoles.has(r.id) ? 'checked' : ''} /><span class="role-check"></span><span><strong>${r.label}</strong><small>${(r.typicalMethods || []).slice(0, 2).join(' · ')}</small></span></label>`).join('')}
          </div>
          <div class="role-error" id="settings-role-error" hidden>${t('Keep at least one role enabled.')}</div>
        </section>

        <section class="settings-section settings-two-col">
          <div>
            <h3>${t('Sound')}</h3>
            <label class="slider-field"><span>${t('Music volume')} <output id="out-music">${Math.round(initial.musicVolume * 100)}%</output></span><input type="range" id="settings-music" min="0" max="1" step="0.05" value="${initial.musicVolume}" /></label>
            <label class="slider-field"><span>${t('Sound effects')} <output id="out-sfx">${Math.round(initial.sfxVolume * 100)}%</output></span><input type="range" id="settings-sfx" min="0" max="1" step="0.05" value="${initial.sfxVolume}" /></label>
          </div>
          <div>
            <h3>${t('Reading & motion')}</h3>
            <label class="field"><span>${t('Text speed')}</span>
              <select id="settings-speed">
                <option value="slow" ${initial.textSpeed === 'slow' ? 'selected' : ''}>${t('Slow')}</option>
                <option value="normal" ${initial.textSpeed === 'normal' ? 'selected' : ''}>${t('Normal')}</option>
                <option value="fast" ${initial.textSpeed === 'fast' ? 'selected' : ''}>${t('Fast')}</option>
                <option value="instant" ${initial.textSpeed === 'instant' ? 'selected' : ''}>${t('Instant')}</option>
              </select>
            </label>
            <label class="check-field"><input type="checkbox" id="settings-motion" ${initial.reducedMotion ? 'checked' : ''} /><span class="role-check"></span><span><strong>${t('Reduce motion')}</strong><small>${t('Static starfield, fewer floating animations.')}</small></span></label>
          </div>
        </section>

        ${inGame ? `
        <section class="settings-section">
          <h3>${t('Save data')}</h3>
          <p class="settings-note">${t('Your commission autosaves to this browser. Export a JSON backup to move it to another browser, or import one here or on the title screen.')}</p>
          <div class="settings-data-actions">
            <button class="btn btn-ghost btn-small" id="settings-export">⬇ ${t('Export save (.json)')}</button>
            <button class="btn btn-ghost btn-small" id="settings-import">⬆ ${t('Import save file')}</button>
            <button class="btn btn-ghost btn-small btn-danger-ghost" id="settings-title">${t('Return to title')}</button>
            <input type="file" id="settings-file" accept="application/json,.json" hidden />
          </div>
        </section>` : `
        <section class="settings-section">
          <h3>${t('Save data')}</h3>
          <div class="settings-data-actions">
            <button class="btn btn-ghost btn-small" id="settings-import">⬆ ${t('Import a save file')}</button>
            <input type="file" id="settings-file" accept="application/json,.json" hidden />
          </div>
        </section>`}

        <p class="disclaimer-line"><strong>${t('Learning & entertainment only.')}</strong> ${t('Social Spacellor is not professional advice, diagnosis, or a substitute for supervised social-work practice. All clients are fictional.')}</p>
      </div>
      <footer class="settings-foot">
        <button class="btn btn-ghost" id="settings-cancel">${t('Cancel')}</button>
        <button class="btn btn-primary" id="settings-save">${t('Save options')}</button>
      </footer>
    </div>`;
  document.querySelector('#overlay-root').appendChild(layer);

  const $ = (sel) => layer.querySelector(sel);
  const musicEl = $('#settings-music');
  const sfxEl = $('#settings-sfx');

  function close({ saved = false } = {}) {
    if (activeSettingsClose === close) activeSettingsClose = null;
    if (!saved) {
      // Restore previewed volumes.
      applyVolumes(initial);
    }
    document.removeEventListener('keydown', onKey);
    layer.remove();
    if (onClose) onClose();
  }
  activeSettingsClose = close;
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  function syncRoleCards() {
    selectedRoles = new Set(Array.from(layer.querySelectorAll('#settings-roles input:checked')).map((i) => i.value));
    layer.querySelectorAll('.settings-role').forEach((card) => {
      const cb = card.querySelector('input');
      card.classList.toggle('checked', cb.checked);
    });
    $('#settings-role-error').hidden = selectedRoles.size > 0;
  }
  layer.querySelector('#settings-roles').addEventListener('change', () => { sfx('click'); syncRoleCards(); });

  musicEl.addEventListener('input', () => {
    setMusicVolume(Number(musicEl.value));
    $('#out-music').textContent = `${Math.round(Number(musicEl.value) * 100)}%`;
  });
  let lastSfxTick = 0;
  sfxEl.addEventListener('input', () => {
    setSfxVolume(Number(sfxEl.value));
    $('#out-sfx').textContent = `${Math.round(Number(sfxEl.value) * 100)}%`;
    const now = Date.now();
    if (now - lastSfxTick > 180) {
      lastSfxTick = now;
      sfx('hover');
    }
  });
  $('.check-field')?.addEventListener('change', () => sfx('click'));

  $('#settings-x').addEventListener('click', () => { sfx('back'); close(); });
  $('#settings-cancel').addEventListener('click', () => { sfx('back'); close(); });
  layer.addEventListener('click', (e) => {
    if (e.target === layer) close();
  });

  $('#settings-save').addEventListener('click', () => {
    syncRoleCards();
    if (!selectedRoles.size) {
      $('#settings-role-error').hidden = false;
      toast(t('Keep at least one role enabled.'), { type: 'warn' });
      sfx('error');
      return;
    }
    const newSettings = {
      roles: [...selectedRoles],
      musicVolume: Number(musicEl.value),
      sfxVolume: Number(sfxEl.value),
      textSpeed: $('#settings-speed').value,
      reducedMotion: $('#settings-motion').checked
    };
    applyVolumes(newSettings);
    if (inGame && ctx.state) {
      ctx.state.settings = { ...ctx.state.settings, ...newSettings };
      if (ctx.setMotionPreference) ctx.setMotionPreference(newSettings.reducedMotion);
      let addedClients = [];
      let addedRequests = [];
      try {
        addedClients = applyUnlockWave(ctx.state, data.clients, data.planets, (data.campaign && data.campaign.unlockEverySessions) || 2);
        addedRequests = ensureRequests(ctx.state, data.clients, config);
      } catch (err) {
        console.warn('Role update failed', err);
      }
      ctx.save();
      ctx.refresh();
      if (addedClients.length || addedRequests.length) {
        const n = addedClients.length;
        const msg = n === 1
          ? t('Options saved. 1 new client reached out; check your smart device.')
          : t('Options saved. {n} new clients reached out; check your smart device.', { n });
        toast(msg, { type: 'success' });
      } else {
        toast(t('Options saved.'), { type: 'success' });
      }
    } else if (ctx.persistTitleSettings) {
      ctx.persistTitleSettings(newSettings);
      toast(t('Options saved.'), { type: 'success' });
    }
    sfx('success');
    close({ saved: true });
  });

  let activeFileInput = null;
  function handleImportFile(file) {
    if (!file) return;
    readFileText(file)
      .then((text) => {
        if (ctx.importSaveText) ctx.importSaveText(text, { fromSettings: true });
      })
      .catch((err) => {
        toast(err.message || t('Could not read that file.'), { type: 'warn' });
        sfx('error');
      });
  }

  const fileInput = layer.querySelector('#settings-file');
  fileInput.addEventListener('change', () => {
    handleImportFile(fileInput.files && fileInput.files[0]);
    fileInput.value = '';
  });
  const importBtn = layer.querySelector('#settings-import');
  if (importBtn) importBtn.addEventListener('click', () => { sfx('click'); fileInput.click(); });

  const exportBtn = layer.querySelector('#settings-export');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      if (!ctx.state) return;
      const name = `${(ctx.state.player && ctx.state.player.name) || 'spacellor'}-day${ctx.state.clock.day}.json`.replace(/[^a-z0-9_.-]+/gi, '_');
      downloadText(name, exportSave(ctx.state));
      sfx('page');
      toast(t('Save exported as a JSON file.'), { type: 'success' });
    });
  }
  const titleBtn = layer.querySelector('#settings-title');
  if (titleBtn) {
    titleBtn.addEventListener('click', () => {
      sfx('back');
      document.removeEventListener('keydown', onKey);
      layer.remove();
      if (ctx.save) ctx.save();
      if (ctx.goTitle) ctx.goTitle();
    });
  }
}
